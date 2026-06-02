# autovehicle/utils.py

import random
import time


def human_delay(min_delay=0.5, max_delay=1.5):
    time.sleep(random.uniform(min_delay, max_delay))
