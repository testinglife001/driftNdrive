from tqdm import tqdm


def log(msg):
    print(msg)


def progress(iterable):
    return tqdm(iterable)