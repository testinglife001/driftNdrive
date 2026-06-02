# autovehicle/management/commands/run_automation.py


from django.core.management.base import BaseCommand
from autovehicle.extension.auto_filler import FormAutomation
from autovehicle.extension.fb_group_poster import FacebookGroupPoster


class Command(BaseCommand):
    help = 'Run automation commands'

    def add_arguments(self, parser):
        parser.add_argument('action', type=str)
        parser.add_argument('--id', type=int)
        parser.add_argument('--url', type=str, default='https://example.com/post')
        parser.add_argument('--group', type=str, default='https://facebook.com/groups/example')

    def handle(self, *args, **options):
        action = options['action']
        vehicle_id = options['id']

        if action == 'fill_form':
            automation = FormAutomation(vehicle_id, options['url'])
            automation.run()
            self.stdout.write(self.style.SUCCESS('Form automation completed'))

        elif action == 'post_fb':
            poster = FacebookGroupPoster(vehicle_id)
            poster.post_to_group(options['group'])
            self.stdout.write(self.style.SUCCESS('Facebook post completed'))

