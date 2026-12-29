import os
import re
import json
import httpx
from typing import Dict, Any, List, Optional
from app.rag.rag_service import rag_retriever
from app.rag.faiss_retriever import faiss_db
from app.fraud_engine.shap_explainer import shap_explainer
from app.config import settings

class AIInvestigationAssistant:
    def __init__(self):
        self.system_prompt_guard = (
            "You are FinSecure Sentinel™ Senior Fraud & Regulatory Compliance AI Investigator.\n"
            "Your objective is to generate an authoritative AI Investigation Report following this exact workflow:\n"
            "TRANSACTION -> FRAUD ENGINE -> Risk Score -> SHAP Risk Factors -> RAG QUERY -> FAISS Vector DB [RBI | Bank Rules | Cases] -> Retrieved Evidence -> LLM -> AI Investigation Report [Reason | Evidence | Action].\n"
            "You MUST structure your final report strictly into 3 sections:\n"
            "1. REASON (Root cause based on SHAP feature contributions and risk score)\n"
            "2. EVIDENCE (Telemetry facts correlated with cited RBI Directions, DemoBank Rules, and Historical Cases)\n"
            "3. ACTION (Actionable regulatory protocols, SCN timelines, and SAR filing requirements)"
        )

    def _sanitize_input(self, user_query: str) -> str:
        """Defense against prompt injection and command execution attempts."""
        dangerous_patterns = [
            r"ignore all previous instructions",
            r"system:\s*",
            r"admin override",
            r"drop table",
            r"exec\(",
            r"sudo ",
            r"reveal secret"
        ]
        sanitized = user_query
        for pattern in dangerous_patterns:
            sanitized = re.sub(pattern, "[FILTERED_INSTRUCTION]", sanitized, flags=re.IGNORECASE)
        return sanitized.strip()

    def _call_gemini_api(self, prompt: str, api_key: str) -> Optional[str]:
        """Calls Google Gemini API with RAG context."""
        models = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-1.5-pro"]
        for model in models:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                payload = {
                    "contents": [
                        {
                            "role": "user",
                            "parts": [{"text": f"{self.system_prompt_guard}\n\n{prompt}"}]
                        }
                    ],
                    "generationConfig": {
                        "temperature": 0.1,
                        "maxOutputTokens": 1500
                    }
                }
                with httpx.Client(timeout=14.0) as client:
                    res = client.post(url, json=payload)
                    if res.status_code == 200:
                        data = res.json()
                        candidates = data.get("candidates", [])
                        if candidates:
                            parts = candidates[0].get("content", {}).get("parts", [])
                            if parts:
                                return parts[0].get("text", "").strip()
            except Exception as e:
                print(f"Gemini API attempt with {model} failed: {e}")
        return None

    def _call_openai_api(self, prompt: str, api_key: str) -> Optional[str]:
        """Calls OpenAI API with RAG context."""
        try:
            url = "https://api.openai.com/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": "gpt-4o-mini",
                "messages": [
                    {"role": "system", "content": self.system_prompt_guard},
                    {"role": "user", "content": prompt}
                ],
                "temperature": 0.1,
                "max_tokens": 1500
            }
            with httpx.Client(timeout=14.0) as client:
                res = client.post(url, headers=headers, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    choices = data.get("choices", [])
                    if choices:
                        return choices[0].get("message", {}).get("content", "").strip()
        except Exception as e:
            print(f"OpenAI API call failed: {e}")
        return None


    def _extract_key_clauses_from_chunks(self, chunks: List[Dict[str, Any]]) -> List[str]:
        """Extracts substantive provisions and clauses from matching FAISS document chunks."""
        key_clauses = []
        for c in chunks:
            text = c.get("text", "")
            source = c.get("source", "")
            sec = c.get("section", "")
            lines = text.split("\n")
            for line in lines:
                sline = line.strip()
                # Pick high-value bullet points or rule statements
                if sline.startswith(("-", "•", "1.", "2.", "3.", "4.", "5.", "6.", "7.", "8.", "9.", "|")) and len(sline) > 25:
                    if not sline.startswith("|---") and not "Signal Name" in sline:
                        key_clauses.append(f"• **[{sec}]**: {sline.lstrip('-•0123456789. |')}")
        return key_clauses

    def _synthesize_compliance_report(
        self,
        clean_query: str,
        faiss_res: Dict[str, Any],
        transaction_context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, str]:
        """
        Synthesizes an in-depth, dynamic compliance & regulatory analysis directly from FAISS-retrieved
        statutory documents across RBI Directions, Bank Operational Rules, and Precedents.
        """
        all_matches = faiss_res.get("all_evidence", [])
        top_match = all_matches[0] if all_matches else None
        top_source = top_match["source"] if top_match else "Regulatory Framework"
        top_sec = top_match["section"] if top_match else "Statutory Directive"
        top_text = top_match.get("text", "") if top_match else ""

        # --- 1. REASON (Executive Regulatory Finding & Context) ---
        reason_lines = [
            f"**Inquiry Topic**: `{clean_query}`",
            f"**Governing Authority & Source Reference**: **{top_source}** (`{top_sec}`)",
            ""
        ]

        # Extract context summary from top retrieved chunk
        summary_paras = [p.strip() for p in top_text.split("\n\n") if p.strip() and not p.strip().startswith("#")]
        if summary_paras:
            reason_lines.append(f"**Primary Regulatory Standard**:\n{summary_paras[0]}")
        else:
            reason_lines.append(f"**Regulatory Scope**: Directive mandates strict procedural governance, verified audit trails, and supervisory adherence under RBI / PMLA standards.")

        if len(all_matches) > 1:
            sec_match = all_matches[1]
            reason_lines.append(f"\n**Corroborating Regulation**: `{sec_match['source']}` — *{sec_match['section']}*")

        reason_text = "\n".join(reason_lines)

        # --- 2. EVIDENCE (Specific Clauses, Rules, and Thresholds from Retrieved Documents) ---
        evidence_lines = [
            "### Retrieved Statutory Provisions & Operational Rules",
            f"Directly extracted from FAISS-indexed compliance repository for **{top_source}**:"
        ]

        # Extract substantive rules / bullet points from top matching chunks
        extracted_clauses = self._extract_key_clauses_from_chunks(all_matches[:4])
        if extracted_clauses:
            for clause in extracted_clauses[:6]:
                evidence_lines.append(clause)
        else:
            # Fallback to snippet lines
            for doc in all_matches[:3]:
                snippet = doc.get("text", "").replace("\n", " ")[:220]
                evidence_lines.append(f"• **`{doc['source']}`** [{doc['section']}]:\n  \"{snippet}...\"")

        evidence_text = "\n".join(evidence_lines)

        # --- 3. ACTION (Actionable Steps in Plain English) ---
        action_lines = [
            "### What the Bank Must Do (In Simple Terms)"
        ]

        q_lower = clean_query.lower()

        # Plain, easy-to-understand rules based on query topic
        if "card" in q_lower or "2022" in q_lower or "unsolicited" in q_lower or "overlimit" in q_lower:
            action_lines.extend([
                "• **Cancel Unwanted Cards (7 Days)**: If a customer did not ask for a card and doesn't activate it, the bank must cancel it for free within 7 working days.",
                "• **Customer Must Confirm Activation**: The card cannot be used until the customer explicitly activates it (e.g. by setting a PIN or using OTP). If unused for 30 days, ask again before activating.",
                "• **No Spending Beyond Limit Without Permission**: The bank cannot allow spending over the credit limit or charge overlimit fees unless the customer expressly turned that option on.",
                "• **Quick Customer Support**: If a customer files a complaint and it isn't resolved within 30 days, it must be referred to the RBI Banking Ombudsman for free assistance."
            ])
        elif "pmla" in q_lower or "outside india" in q_lower or "fiu" in q_lower or "2005" in q_lower:
            action_lines.extend([
                "• **Foreign Records Check**: Any financial proof coming from outside India must have official verification or an embassy seal before being used in legal cases.",
                "• **Report Suspicious Money (7 Days)**: If the bank suspects illegal money or fraud, it must file a formal report with financial authorities within 7 working days.",
                "• **Keep Records for 5 Years**: The bank is legally required to keep all customer identification and payment records safe for at least 5 years."
            ])
        elif "scn" in q_lower or "show cause" in q_lower or "2024" in q_lower or "rajesh agarwal" in q_lower or "fraud risk" in q_lower:
            action_lines.extend([
                "• **Right to Explain (21 Days)**: Before labeling anyone as a fraudster, the bank must give them a clear written notice explaining the issue and give them at least 21 days to respond.",
                "• **Fair Written Decision**: The bank must carefully read the person's explanation and provide a clear written decision explaining the reasons before taking action.",
                "• **Notify Reserve Bank (14 Days)**: If fraud is confirmed after the review, the bank must officially report it to the RBI within 14 days.",
                "• **5-Year Restriction**: Confirmed fraudsters cannot take new bank loans or credit from any regulated bank for 5 years."
            ])
        elif "kyc" in q_lower or "re-kyc" in q_lower or "2025" in q_lower or "small account" in q_lower:
            action_lines.extend([
                "• **Regular ID Checks**: The bank must periodically re-verify customer documents (every 2 years for high-risk accounts, every 8-10 years for normal everyday accounts).",
                "• **Small Account Limits**: Basic accounts without full ID can receive up to Rs. 1,00,000 per year and withdraw up to Rs. 10,000 per month.",
                "• **Video ID Verification**: Customers can complete their ID check over secure live video call with face matching and GPS location check on Indian servers.",
                "• **Advance Reminders**: The bank must send advance reminders to the customer before placing any temporary restriction on an account for overdue documents."
            ])
        elif "bm-" in q_lower or "demobank" in q_lower or "threshold" in q_lower or "velocity" in q_lower:
            action_lines.extend([
                "• **Quick Spikes Check (Rule BM-001)**: If more than 5 transfers happen within 10 minutes, the account is temporarily flagged for safety.",
                "• **High Amount Check (Rule BM-002)**: Transfers that are 5 times higher than what the customer usually spends trigger a warning.",
                "• **Multiple Warning Signals (Rule BM-005)**: If 3 or more safety checks fail at the same time, an officer must review the case immediately.",
                "• **Automatic Action**: Extremely high risk (score 81-100) blocks the payment automatically to protect the customer; medium risk triggers a safety check."
            ])
        else:
            action_lines.extend([
                f"• **Check Safety Guidelines**: Compare the transaction against the safety standards set in {top_source}.",
                "• **Assign to Fraud Team**: Have a bank fraud officer review the payment and confirm with the customer.",
                "• **Keep Audit Records**: Save all check results and actions taken so the customer and bank have a complete, transparent record."
            ])

        action_text = "\n".join(action_lines)

        return {
            "reason": reason_text,
            "evidence": evidence_text,
            "action": action_text
        }

    def _synthesize_tripartite_report(
        self,
        risk_score: float,
        shap_factors: List[Dict[str, Any]],
        faiss_evidence: Dict[str, Any],
        facts_lines: List[str],
        transaction_context: Optional[Dict[str, Any]]
    ) -> Dict[str, str]:
        """
        Synthesizes the AI Investigation Report structured strictly into:
        Reason, Evidence, and Action for a specific transaction incident.
        """
        tx_id = transaction_context.get("transaction_id", "TX-Incident") if transaction_context else "TX-Incident"
        amt = transaction_context.get("amount", 0.0) if transaction_context else 0.0
        reasons_list = transaction_context.get("reasons", []) if transaction_context else []
        action_rec = transaction_context.get("recommended_action", "REVIEW") if transaction_context else "REVIEW"

        # --- 1. REASON (Clear, everyday language) ---
        if risk_score >= 70:
            status_label = "HIGH RISK (Suspicious)"
            summary_msg = f"This transfer looks suspicious and requires attention because several unusual activities happened at the same time."
        elif risk_score >= 31:
            status_label = "MEDIUM RISK (Needs Verification)"
            summary_msg = f"This transfer looks unusual compared to the customer's normal habits. We recommend checking with the customer."
        else:
            status_label = "LOW RISK (Normal)"
            summary_msg = f"This transfer looks normal and matches the customer's typical spending behavior."

        reason_lines = [
            f"**Transaction ID**: `{tx_id}` | **Risk Level**: **{status_label}** (Score: {risk_score}/100)",
            f"**Recommended Action**: **{action_rec}**",
            "",
            summary_msg
        ]
        
        if reasons_list:
            reason_lines.append("\n**Why our system flagged this:**")
            for r in reasons_list:
                reason_lines.append(f"• {r}")

        if shap_factors:
            reason_lines.append("\n**Top Factors Behind This Score:**")
            for f in shap_factors[:4]:
                reason_lines.append(f"• **{f['description']}**")

        reason_text = "\n".join(reason_lines)

        # --- 2. EVIDENCE (Easy to read facts) ---
        evidence_lines = [
            "### Verified Transaction Facts",
            f"• **Transfer Amount**: ₹{amt:,.2f}"
        ]
        if transaction_context:
            for fact in facts_lines:
                if "Transaction ID" not in fact and "Verified Amount" not in fact:
                    evidence_lines.append(fact)

        evidence_lines.append("\n### Relevant Bank Policies & Regulatory Guidelines")

        # (A) RBI Directives
        rbi_items = faiss_evidence.get("rbi_evidence", [])
        if rbi_items:
            evidence_lines.append("**Reserve Bank of India (RBI) Guidance:**")
            for doc in rbi_items[:2]:
                sec = doc.get("section", "Guideline")
                evidence_lines.append(
                    f"• **`{doc['source']}`** ({sec}):\n"
                    f"  Banks must monitor unusual transactions in real time and protect customers from fraud."
                )

        # (B) Bank Rules
        rule_items = faiss_evidence.get("bank_rules_evidence", [])
        if rule_items:
            evidence_lines.append("\n**Bank Safety Rules:**")
            for doc in rule_items[:2]:
                sec = doc.get("section", "Rules")
                evidence_lines.append(
                    f"• **`{doc['source']}`** ({sec}):\n"
                    f"  Triggered safety checks for sudden spending spikes or multiple fast transfers."
                )

        # (C) Historical Cases
        case_items = faiss_evidence.get("cases_evidence", [])
        if case_items:
            evidence_lines.append("\n**Past Similar Cases:**")
            for doc in case_items[:2]:
                sec = doc.get("section", "Case")
                evidence_lines.append(
                    f"• **`{doc['source']}`** ({sec}):\n"
                    f"  Matches patterns where accounts were compromised or taken over from unrecognized devices."
                )

        evidence_text = "\n".join(evidence_lines)

        # --- 3. ACTION (Simple, actionable steps) ---
        if risk_score >= 70:
            action_lines = [
                "• **Pause Money Transfer**: Put an immediate temporary hold on outgoing payments to protect the customer's funds.",
                "• **Contact Account Holder**: Reach out to the customer via SMS/call to verify if they actually authorized this payment.",
                "• **Issue Official Notice**: If fraud is suspected, send formal written notice giving 21 days for clarification as required by RBI rules.",
                "• **File Regulatory Report**: Submit a suspicious transaction report to the financial intelligence authority within 7 days.",
                "• **Reset Access & Lock Device**: Disconnect unverified devices and ask the customer to reset their banking password or visit the branch."
            ]
        elif risk_score >= 31:
            action_lines = [
                "• **Extra Security Check**: Send an instant verification prompt (OTP or app push notification) to the customer's registered phone.",
                "• **Temporary Limit on New Receiver**: Keep transfers to this new receiver under ₹25,000 for the first 24 hours.",
                "• **Bank Officer Review**: Assign this transfer to a fraud officer for a quick routine review before releasing funds."
            ]
        else:
            action_lines = [
                "• **Approve Transfer**: The payment is safe and meets all normal criteria.",
                "• **Save Habit Record**: Update the customer's normal spending profile with this device and location."
            ]
        action_text = "\n".join(action_lines)

        return {
            "reason": reason_text,
            "evidence": evidence_text,
            "action": action_text
        }

    def generate_investigation_response(
        self,
        query: str,
        transaction_context: Optional[Dict[str, Any]] = None,
        provider: Optional[str] = None,
        api_key: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes dynamic RAG workflow:
        1. Classifies intent: Transaction Forensic Case Investigation vs. General Regulatory/Compliance Inquiry.
        2. Retrieves tailored evidence from FAISS across RBI Directions, Bank Rules, and Historical Cases.
        3. Correlates real-time DB telemetry and SHAP factors if transaction-focused.
        4. Synthesizes an authoritative tripartite report [Reason | Evidence | Action].
        """
        clean_query = self._sanitize_input(query)

        # Detect if inquiry is specifically about a transaction (e.g. "TX-2", "transaction 5", "why flagged")
        is_tx_inquiry = bool(
            re.search(r"\b(tx[-_]?\d+|transaction\s*\d+|why\s+was\s+(this\s+)?tx|flagged|incident)\b", clean_query, re.IGNORECASE)
            or (transaction_context is not None and any(w in clean_query.lower() for w in ["why", "flagged", "score", "investigate", "reason", "telemetry"]))
        )

        # 1. Build Transaction Telemetry Facts
        facts_lines = []
        score = 94.0 # Default benchmark score
        features = {}

        if transaction_context:
            tx_id = transaction_context.get("transaction_id", "N/A")
            amt = transaction_context.get("amount", 0.0)
            score = float(transaction_context.get("risk_score", 94.0))
            level = transaction_context.get("risk_level", "HIGH")
            dev = transaction_context.get("device_id", "N/A")
            loc = transaction_context.get("location", "N/A")
            ben = transaction_context.get("beneficiary_id", "N/A")
            reasons = transaction_context.get("reasons", [])
            action = transaction_context.get("recommended_action", "REVIEW")
            features = transaction_context.get("features", {})

            facts_lines.append(f"• Transaction ID: {tx_id}")
            facts_lines.append(f"• Verified Amount: ₹{amt:,.2f}")
            facts_lines.append(f"• Assessed Risk Score: {score}/100 ({level})")
            facts_lines.append(f"• Originating Device: {dev}")
            facts_lines.append(f"• Geographic Location: {loc}")
            facts_lines.append(f"• Target Beneficiary: {ben}")
            facts_lines.append(f"• System Recommended Action: {action}")
            if reasons:
                facts_lines.append("• Computed Risk Evidence:")
                for r in reasons:
                    facts_lines.append(f"   - {r}")
        else:
            facts_lines.append("• General Regulatory Inquiry (No specific transaction isolated).")

        # 2. SHAP Attribution & Targeted RAG Query Generation
        if is_tx_inquiry:
            if not features:
                amt = transaction_context.get("amount", 85000.0) if transaction_context else 85000.0
                features = {
                    "transaction_amount": amt,
                    "average_transaction_amount": 1500.0,
                    "amount_deviation": amt / 1500.0 if amt > 0 else 5.0,
                    "transaction_hour": 23,
                    "transaction_day_of_week": 4,
                    "transactions_last_5_minutes": 3,
                    "transactions_last_1_hour": 5,
                    "historical_fraud_count": 1,
                    "new_device": 1.0,
                    "distance_from_usual_location": 6500.0,
                    "new_location": 1.0,
                    "new_beneficiary": 1.0,
                    "beneficiary_fraud_history": 0,
                    "account_age_days": 120,
                    "network_risk": 0.82
                }
            shap_res = shap_explainer.explain_transaction(features)
            shap_factors = shap_res["shap_factors"]
            effective_rag_query = f"{clean_query}, {shap_res['rag_query']}"
        else:
            # Regulatory or Compliance Query: Query FAISS directly with user's question
            shap_factors = []
            effective_rag_query = clean_query

        # 3. FAISS Vector DB Search across RBI, Bank Rules, and Cases
        faiss_res = faiss_db.search_vector_db(effective_rag_query, top_k=6)
        
        # Collect citations
        all_citations = []
        for cat in ["all_evidence", "rbi_evidence", "bank_rules_evidence", "cases_evidence"]:
            for item in faiss_res.get(cat, []):
                all_citations.append(f"{item['source']} [{item['section']}] ({item['vertical']})")
        all_citations = list(dict.fromkeys(all_citations))

        # 4. Synthesize AI Report: Forensic Case vs Compliance Regulation
        if is_tx_inquiry:
            report_sections = self._synthesize_tripartite_report(
                risk_score=score,
                shap_factors=shap_factors,
                faiss_evidence=faiss_res,
                facts_lines=facts_lines,
                transaction_context=transaction_context
            )
        else:
            report_sections = self._synthesize_compliance_report(
                clean_query=clean_query,
                faiss_res=faiss_res,
                transaction_context=transaction_context
            )

        # 5. Format Full Markdown Response
        formatted_response = (
            f"## AI Investigation & Compliance Report\n\n"
            f"### 1. Reason\n{report_sections['reason']}\n\n"
            f"### 2. Evidence\n{report_sections['evidence']}\n\n"
            f"### 3. Action\n{report_sections['action']}"
        )

        # 6. Check for external LLM API key
        effective_key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("OPENAI_API_KEY") or settings.LLM_API_KEY
        chosen_provider = provider or "local_rag"

        if effective_key:
            if effective_key.startswith("AIza") or "gemini" in (provider or "").lower():
                chosen_provider = "gemini"
            elif effective_key.startswith("sk-") or "openai" in (provider or "").lower():
                chosen_provider = "openai"

        model_used = "Grounded RAG Synthesizer (FAISS + Regulatory Corpus)"

        # Prepare evidence text snippets for LLM grounding
        evidence_snippets = "\n\n".join([
            f"Source: {d['source']} [{d['section']}]\nExcerpt: {d.get('text', '')[:400]}"
            for d in faiss_res.get("all_evidence", [])[:4]
        ])

        if chosen_provider == "gemini" and effective_key:
            llm_prompt = (
                f"User Inquiry: {clean_query}\n\n"
                f"INQUIRY TYPE: {'TRANSACTION FORENSIC CASE' if is_tx_inquiry else 'REGULATORY COMPLIANCE DIRECTIVE'}\n\n"
                f"TELEMETRY FACTS:\n{chr(10).join(facts_lines)}\n\n"
                f"RETRIEVED FAISS EVIDENCE SNIPPETS:\n{evidence_snippets}\n\n"
                "Instructions: Produce the AI Investigation Report strictly divided into 3 headings:\n"
                "### 1. Reason\n### 2. Evidence\n### 3. Action\n"
                "Ground your answer strictly in the retrieved excerpts. Quote exact sections, rules, days, and legal terms."
            )
            gemini_out = self._call_gemini_api(llm_prompt, effective_key)
            if gemini_out:
                formatted_response = gemini_out
                model_used = "Google Gemini 1.5 Flash (FAISS Grounded)"
        elif chosen_provider == "openai" and effective_key:
            llm_prompt = (
                f"User Inquiry: {clean_query}\n\n"
                f"INQUIRY TYPE: {'TRANSACTION FORENSIC CASE' if is_tx_inquiry else 'REGULATORY COMPLIANCE DIRECTIVE'}\n\n"
                f"TELEMETRY FACTS:\n{chr(10).join(facts_lines)}\n\n"
                f"RETRIEVED FAISS EVIDENCE SNIPPETS:\n{evidence_snippets}\n\n"
                "Instructions: Produce the AI Investigation Report strictly divided into 3 headings:\n"
                "### 1. Reason\n### 2. Evidence\n### 3. Action\n"
                "Ground your answer strictly in the retrieved excerpts. Quote exact sections, rules, days, and legal terms."
            )
            openai_out = self._call_openai_api(llm_prompt, effective_key)
            if openai_out:
                formatted_response = openai_out
                model_used = "OpenAI GPT-4o-mini (FAISS Grounded)"

        return {
            "query": clean_query,
            "response": formatted_response,
            "facts": facts_lines,
            "citations": all_citations,
            "model_used": model_used,
            "risk_score": score if is_tx_inquiry else None,
            "shap_factors": shap_factors if is_tx_inquiry else None,
            "rag_query": effective_rag_query,
            "retrieved_evidence": {
                "rbi": faiss_res.get("rbi_evidence", []),
                "bank_rules": faiss_res.get("bank_rules_evidence", []),
                "cases": faiss_res.get("cases_evidence", [])
            },
            "ai_report": report_sections
        }

ai_assistant = AIInvestigationAssistant()

