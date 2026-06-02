# autovehicle/extension/field_mapper.py
from difflib import SequenceMatcher
from .selectors import FIELD_SELECTORS


class IntelligentFieldMapper:

    @staticmethod
    def similarity(a, b):
        return SequenceMatcher(None, a.lower(), b.lower()).ratio()

    @staticmethod
    def match_field(label_text):
        label_text = label_text.lower().strip()

        best_match = None
        best_score = 0

        for field, keywords in FIELD_SELECTORS.items():
            for keyword in keywords:
                score = IntelligentFieldMapper.similarity(label_text, keyword)

                if score > best_score:
                    best_match = field
                    best_score = score

        if best_score >= 0.5:
            return best_match

        return None


