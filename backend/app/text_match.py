"""Small keyword matching shared by memory and document retrieval."""
import re

_SPLIT = re.compile(r"[\s.,;:!?()\[\]{}<>\"'`|/\\_\-=+*#।“”‘’]+")

_STOPWORDS = set(
    "a an and are as at be but by can do does for from how i in is it me my of "
    "on or please tell that the this to was what when where which who why with "
    "you your about".split()
)


def words(text: str) -> set[str]:
    """Lower-case keywords. Works for Bengali as well as English."""
    result = set()
    for word in _SPLIT.split(text.lower()):
        if len(word) < 2 or word in _STOPWORDS:
            continue
        if word.isascii() and len(word) > 3 and word.endswith("s"):
            word = word[:-1]
        result.add(word)
    return result
