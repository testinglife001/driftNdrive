import asyncio
from django.core.management.base import BaseCommand
from autovehicle.extension.playwright_automation import PlaywrightAutomation

class Command(BaseCommand):
    help = 'Run automation commands using Playwright'

    def add_arguments(self, parser):
        parser.add_argument('action', type=str, help='Action to perform: fill_form or post_fb')
        parser.add_argument('--id', type=int, help='Automobile ID')
        parser.add_argument('--url', type=str, default='https://www.facebook.com/marketplace/create/vehicle')
        parser.add_argument('--group', type=str, default='', help='Single group URL, or comma/newline separated URLs')
        parser.add_argument('--groups', type=str, default='', help='Multiple group URLs, comma/newline separated')

    def handle(self, *args, **options):
        action = options['action']
        automobile_id = options['id']

        if not automobile_id:
            self.stdout.write(self.style.ERROR('Automobile ID (--id) is required'))
            return

        automation = PlaywrightAutomation(automobile_id)

        if action == 'fill_form':
            asyncio.run(automation.fill_marketplace_listing(options['url']))
            self.stdout.write(self.style.SUCCESS(f'Playwright Marketplace automation triggered for ID {automobile_id}'))

        elif action == 'post_fb':
            raw_groups = "\n".join(value for value in [options.get('group') or '', options.get('groups') or ''] if value)
            group_urls = [
                item.strip()
                for chunk in raw_groups.splitlines()
                for item in chunk.split(',')
                if item.strip()
            ]
            group_urls = list(dict.fromkeys(group_urls))
            if not group_urls:
                self.stdout.write(self.style.ERROR('Group URL (--group or --groups) is required for post_fb action'))
                return
            for group_url in group_urls:
                asyncio.run(automation.post_to_group(group_url))
            self.stdout.write(self.style.SUCCESS(f'Playwright Group post automation triggered for ID {automobile_id}; groups={len(group_urls)}'))
        else:
            self.stdout.write(self.style.ERROR(f'Unknown action: {action}'))

