import json
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, UserRole
from app.models.transaction import Transaction
from app.schemas import AIInvestigationRequest, AIInvestigationResponse, RAGDocumentCreate
from app.security.rbac import require_roles
from app.security.rate_limit import check_rate_limit
from app.rag.ai_assistant import ai_assistant
from app.rag.rag_service import rag_retriever
from app.audit.audit_service import record_audit_log

router = APIRouter(prefix="/ai", tags=["AI Investigation Assistant (RAG)"])

@router.get("/documents")
async def list_rag_documents(
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN]))
):
    """
    Returns list of all active regulatory, SOP, and policy documents in the RAG knowledge base.
    """
    return rag_retriever.list_documents()

@router.post("/documents")
async def add_rag_document(
    payload: RAGDocumentCreate,
    request: Request,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """
    Adds and immediately indexes a new regulatory or operational document into the RAG knowledge base.
    """
    await check_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    saved_path = rag_retriever.add_document(
        filename=payload.filename,
        content=payload.content,
        category=payload.category or "custom_guidelines"
    )

    record_audit_log(
        db,
        action="RAG_DOCUMENT_INGESTED",
        resource=payload.filename,
        user_id=current_user.id,
        user_email=current_user.email,
        ip_address=client_ip,
        metadata={"category": payload.category, "file": payload.filename, "size": len(payload.content)}
    )

    return {
        "status": "success",
        "message": f"Document '{payload.filename}' added and indexed successfully into RAG knowledge base.",
        "path": saved_path,
        "total_documents_indexed": len(rag_retriever.documents)
    }

@router.post("/investigate", response_model=AIInvestigationResponse)
async def investigate_with_ai(
    payload: AIInvestigationRequest,
    request: Request,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """
    Interactive investigation inquiry grounded strictly on DB transaction evidence
    and retrieved RAG policy documents.
    """
    await check_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    tx_context = None
    target_tx_id = payload.transaction_id

    # If query mentions a specific transaction like TX-2 or Transaction 5, prioritize it
    import re
    tx_match = re.search(r"\b(?:tx[-_]?|transaction\s*)(\d+)\b", payload.query, re.IGNORECASE)
    if tx_match:
        target_tx_id = int(tx_match.group(1))

    if target_tx_id:
        tx = db.query(Transaction).filter(Transaction.id == target_tx_id).first()
        if tx:
            alert = tx.fraud_alert
            try:
                reasons = json.loads(alert.reasons) if alert and alert.reasons else []
            except Exception:
                reasons = [alert.reasons] if alert and alert.reasons else []
                
            tx_context = {
                "transaction_id": f"TX-{tx.id}",
                "amount": tx.amount,
                "risk_score": alert.risk_score if alert else 15.0,
                "risk_level": alert.risk_level if alert else "LOW",
                "device_id": tx.device_id,
                "location": tx.location,
                "beneficiary_id": tx.beneficiary_id,
                "recommended_action": alert.recommended_action if alert else "APPROVE",
                "reasons": reasons
            }

    dossier = ai_assistant.generate_investigation_response(
        query=payload.query,
        transaction_context=tx_context,
        provider=payload.provider,
        api_key=payload.api_key
    )

    record_audit_log(
        db,
        action="AI_INVESTIGATION_QUERY",
        resource=f"TX-{payload.transaction_id}" if payload.transaction_id else "GENERAL_RAG",
        user_id=current_user.id,
        user_email=current_user.email,
        ip_address=client_ip,
        metadata={
            "query": payload.query[:120], 
            "citations": dossier["citations"],
            "model_used": dossier.get("model_used", "Local RAG")
        }
    )

    return AIInvestigationResponse(
        query=dossier["query"],
        response=dossier["response"],
        facts=dossier["facts"],
        citations=dossier["citations"],
        model_used=dossier.get("model_used", "Grounded RAG Synthesizer (FAISS + SHAP)"),
        risk_score=dossier.get("risk_score"),
        shap_factors=dossier.get("shap_factors"),
        rag_query=dossier.get("rag_query"),
        retrieved_evidence=dossier.get("retrieved_evidence"),
        ai_report=dossier.get("ai_report")
    )
