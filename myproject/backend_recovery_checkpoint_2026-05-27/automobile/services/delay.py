# 📁 automobile/services/delay.py
import time
import random

def human_delay(a=1, b=3):
    time.sleep(random.uniform(a, b))

def post_delay():
    delay = random.uniform(10, 25)
    print(f"📤 next post in {delay:.2f}s")
    time.sleep(delay)

def long_break():
    delay = random.uniform(60, 120)
    print(f"🛑 break {delay:.2f}s")
    time.sleep(delay)







'''
import time
import random


def human_delay(a=2, b=5):
    t = random.uniform(a, b)
    print(f"⏳ delay {round(t,2)}s")
    time.sleep(t)


def post_delay():
    t = random.uniform(15, 30)
    print(f"📤 next post in {round(t,2)}s")
    time.sleep(t)


def long_break():
    t = random.uniform(60, 120)
    print(f"🛑 cooling {round(t,2)}s")
    time.sleep(t)
'''







'''
# 📁 automobile/services/delay.py
import time
import random


def human_delay(min_s=2, max_s=5):
    t = random.uniform(min_s, max_s)
    print(f"⏳ Delay: {round(t,2)} sec")
    time.sleep(t)


def long_break():
    t = random.uniform(20, 60)
    print(f"🛑 Long break: {round(t,2)} sec")
    time.sleep(t)
'''
