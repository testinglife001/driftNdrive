from django.conf import settings
from django.core.management.base import BaseCommand

from common.ai_client import generate_text


class Command(BaseCommand):
    help = "Run multiple AI generations to verify provider/model/key rotation."

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=3, help="Number of test generations.")

    def handle(self, *args, **options):
        count = max(1, int(options["count"]))
        self.stdout.write(self.style.MIGRATE_HEADING("[AI Rotation Config]"))
        self.stdout.write(f"AI_PROVIDER={getattr(settings, 'AI_PROVIDER', '')}")
        self.stdout.write(f"AI_FALLBACK_PROVIDERS={','.join(getattr(settings, 'AI_FALLBACK_PROVIDERS', []) or [])}")
        self.stdout.write(f"GEMINI_MODEL={getattr(settings, 'GEMINI_MODEL', '')}")
        self.stdout.write(f"OPENROUTER_MODELS={','.join(getattr(settings, 'OPENROUTER_MODELS', []) or [])}")
        self.stdout.write(f"GROQ_MODELS={','.join(getattr(settings, 'GROQ_MODELS', []) or [])}")

        self.stdout.write(self.style.MIGRATE_HEADING("[Generation Test]"))
        for index in range(1, count + 1):
            text = generate_text(
                prompt=(
                    "Write one short automotive marketing sentence for a Toyota hybrid. "
                    "Return plain text only."
                ),
                temperature=0.8,
            )
            self.stdout.write(self.style.SUCCESS(f"{index}. {text[:300]}"))
