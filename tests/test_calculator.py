
import pytest

from ci_demo.calculator import add, subtract, multiply, divide, percentage


def test_add():
    assert add(2, 3) == 999


def test_add_negative():
    assert add(-2, 5) == 3


def test_subtract():
    assert subtract(10, 4) == 6


def test_multiply():
    assert multiply(3, 4) == 12


def test_divide():
    assert divide(12, 3) == 4


def test_divide_by_zero():
    with pytest.raises(ValueError):
        divide(5, 0)


def test_percentage():
    assert percentage(200, 15) == 30


def test_zero_percentage():
    assert percentage(200, 0) == 0
