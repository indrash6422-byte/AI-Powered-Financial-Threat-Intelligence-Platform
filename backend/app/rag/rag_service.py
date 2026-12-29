import os
import re
import math
import glob
from pathlib import Path
from typing import List, Dict, Any

class RAGDocumentRetriever:
    def __init__(self, doc_root: str = None):
        project_root = Path(__file__).resolve().parents[3]
        self.doc_root = os.fspath(Path(doc_root).resolve() if doc_root else project_root / "rag_documents")
        self.documents: List[Dict[str, Any]] = []
        self.doc_tokens: List[List[str]] = []
        self.doc_lengths: List[int] = []
        self.avgdl: float = 1.0
        self.df: Dict[str, int] = {}
        self.stopwords = {
            "the", "and", "for", "are", "was", "with", "what", "how", "when", 
            "where", "which", "that", "this", "from", "have", "been", "has", 
            "had", "our", "you", "your", "about", "under", "does", "tell", 
            "can", "give", "explain", "please", "into", "their", "will", "would",
            "is", "an", "a", "in", "on", "at", "to", "of", "regarding"
        }
        self._load_documents()

    def _clean_title(self, raw: str) -> str:
        return raw.lstrip("#").strip()

    def _extract_tokens(self, text: str) -> List[str]:
        """Extracts normalized search tokens including sub-tokens from hyphenated terms."""
        base = re.findall(r"\b[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*\b", text.lower())
        tokens = []
        for b in base:
            if b not in self.stopwords and len(b) >= 2:
                tokens.append(b)
                if "-" in b:
                    for sub in b.split("-"):
                        if sub not in self.stopwords and len(sub) >= 2:
                            tokens.append(sub)
        return tokens

    def _load_documents(self):
        self.documents.clear()
        md_files = glob.glob(os.path.join(self.doc_root, "**", "*.md"), recursive=True)
        for path in md_files:
            try:
                with open(path, "r", encoding="utf-8") as f:
                    content = f.read()
                    filename = os.path.basename(path)
                    category = os.path.basename(os.path.dirname(path))

                    # Extract primary title
                    first_line = content.split("\n")[0] if content else filename
                    doc_title = self._clean_title(first_line) or filename

                    # Split into semantic sections by ##
                    sections = re.split(r"\n(?=##\s)", content)
                    for idx, section in enumerate(sections):
                        clean_sec = section.strip()
                        if not clean_sec:
                            continue

                        sec_lines = clean_sec.split("\n")
                        sec_header = self._clean_title(sec_lines[0]) if sec_lines else f"Section {idx}"

                        self.documents.append({
                            "source": filename,
                            "doc_title": doc_title,
                            "category": category,
                            "section": sec_header,
                            "text": clean_sec,
                            "full_path": path
                        })
            except Exception as e:
                print(f"Error loading RAG doc {path}: {e}")

        # Precompute tokens and BM25 index
        N = len(self.documents)
        self.doc_tokens = [self._extract_tokens(d["text"]) for d in self.documents]
        self.doc_lengths = [len(t) for t in self.doc_tokens]
        self.avgdl = sum(self.doc_lengths) / max(N, 1)

        self.df = {}
        for dt in self.doc_tokens:
            for token in set(dt):
                self.df[token] = self.df.get(token, 0) + 1

    def search(self, query: str, top_k: int = 4) -> List[Dict[str, Any]]:
        """
        BM25 probabilistic relevance retrieval with document title boosting,
        section title weighting, and exact phrase matching.
        """
        if not self.documents:
            self._load_documents()

        N = len(self.documents)
        q_lower = query.lower().strip()
        q_tokens = self._extract_tokens(query)

        if not q_tokens:
            return [dict(d, relevance_score=1.0) for d in self.documents[:top_k]]

        scored_docs = []

        k1 = 1.2
        b = 0.75

        for i, doc in enumerate(self.documents):
            score = 0.0
            dt = self.doc_tokens[i]
            dl = self.doc_lengths[i]

            # Frequency of tokens in this document
            tf_map = {}
            for t in dt:
                tf_map[t] = tf_map.get(t, 0) + 1

            source_lower = doc["source"].lower()
            title_lower = doc["doc_title"].lower()
            sec_lower = doc["section"].lower()
            text_lower = doc["text"].lower()

            for t in q_tokens:
                doc_freq = self.df.get(t, 0)
                if doc_freq > 0:
                    # Robertson-Spärck Jones IDF
                    idf = math.log(1.0 + (N - doc_freq + 0.5) / (doc_freq + 0.5))
                    tf = tf_map.get(t, 0)
                    
                    # BM25 term saturation
                    term_score = idf * (tf * (k1 + 1.0)) / (tf + k1 * (1.0 - b + b * (dl / self.avgdl)))
                    score += term_score

                    # Title / Filename Boost (High intent)
                    if t in source_lower or t in title_lower:
                        score += idf * 4.0

                    # Section Header Boost
                    if t in sec_lower:
                        score += idf * 3.0

            # Exact phrase match boost (e.g. "unsolicited cards", "receiving records outside india", "bm-001")
            for length in [4, 3, 2]:
                words = q_lower.split()
                if len(words) >= length:
                    for j in range(len(words) - length + 1):
                        subphrase = " ".join(words[j:j + length])
                        if len(subphrase) > 6 and subphrase in text_lower:
                            score += 15.0

            if score > 0.1:
                scored_docs.append((score, doc))

        # Sort descending by relevance score
        scored_docs.sort(key=lambda x: x[0], reverse=True)

        results = []
        seen_keys = set()
        for score, doc in scored_docs:
            key = (doc["source"], doc["section"])
            if key not in seen_keys:
                doc_copy = dict(doc)
                doc_copy["relevance_score"] = round(score, 2)
                results.append(doc_copy)
                seen_keys.add(key)
            if len(results) >= top_k:
                break

        # Fallback if no matches
        if not results and self.documents:
            results = [dict(d, relevance_score=1.0) for d in self.documents[:top_k]]

        return results

    def list_documents(self) -> List[Dict[str, Any]]:
        docs_summary = []
        md_files = glob.glob(os.path.join(self.doc_root, "**", "*.md"), recursive=True)
        for path in md_files:
            try:
                rel_path = os.path.relpath(path, self.doc_root)
                size = os.path.getsize(path)
                with open(path, "r", encoding="utf-8") as f:
                    first_line = f.readline().strip().lstrip("#").strip()
                docs_summary.append({
                    "filename": os.path.basename(path),
                    "path": rel_path.replace("\\", "/"),
                    "title": first_line or os.path.basename(path),
                    "size_bytes": size
                })
            except Exception:
                pass
        return docs_summary

    def add_document(self, filename: str, content: str, category: str = "custom_guidelines") -> str:
        if not filename.endswith(".md"):
            filename += ".md"
        safe_filename = "".join(c for c in filename if c.isalnum() or c in ("-", "_", ".")).strip()
        safe_category = "".join(c for c in category if c.isalnum() or c in ("-", "_")).strip() or "custom_guidelines"
        
        target_dir = os.path.join(self.doc_root, safe_category)
        os.makedirs(target_dir, exist_ok=True)
        target_path = os.path.join(target_dir, safe_filename)
        
        with open(target_path, "w", encoding="utf-8") as f:
            f.write(content)
            
        # Re-index immediately with updated BM25
        self._load_documents()
        return target_path

rag_retriever = RAGDocumentRetriever()
