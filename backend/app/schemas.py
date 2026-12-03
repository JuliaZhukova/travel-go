"""
Pydantic-моделі для валідації даних на рівні API (захист від некоректного вводу).
"""

from datetime import date
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator


class TourCreate(BaseModel):
    country_id: int = Field(..., gt=0)
    title: str = Field(..., min_length=3, max_length=150)
    city: str = Field(..., min_length=2, max_length=100)
    hotel_name: str = Field(..., min_length=2, max_length=150)
    tour_type: Literal["Екскурсійний", "Пляжний", "Сімейний", "Пригодницький"]
    category: Literal["Пляжні", "Гірські", "Екскурсії", "Екопохід", "Круїзи", "Євротур", "Йога-тур"]
    meal_plan: str = Field(..., min_length=2, max_length=60)
    departure_city: str = Field(default="Варшава", max_length=80)
    start_date: date
    end_date: date
    base_price: Decimal = Field(..., gt=0)
    discount_percent: int = Field(default=0, ge=0, le=70)
    total_seats: int = Field(..., gt=0, le=500)
    all_inclusive: bool = False
    has_spa: bool = False
    has_transfer: bool = True
    has_aquapark: bool = False
    is_hot: bool = False
    image_url: str = Field(
        default="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80"
    )
    description: str = Field(..., min_length=10)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date <= self.start_date:
            raise ValueError("Дата завершення туру має бути пізнішою за дату початку")
        return self


class TourUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=150)
    base_price: Optional[Decimal] = Field(None, gt=0)
    discount_percent: Optional[int] = Field(None, ge=0, le=70)
    total_seats: Optional[int] = Field(None, gt=0, le=500)
    available_seats: Optional[int] = Field(None, ge=0, le=500)
    is_hot: Optional[bool] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None


class PublicBookingCreate(BaseModel):
    """Дані з форми «Оформлення замовлення» макета TRAVEL GO."""
    tour_id: int = Field(..., gt=0)
    first_name: str = Field(..., min_length=2, max_length=60)
    last_name: str = Field(..., min_length=2, max_length=60)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=25)
    passport_latin_name: Optional[str] = Field(None, max_length=120)
    passport_number: Optional[str] = Field(None, max_length=20)
    birth_date: Optional[date] = None
    tourists_count: int = Field(default=2, ge=1, le=20)
    payment_method: Literal["card_online", "office_cash", "bank_transfer"] = "card_online"
    notes: Optional[str] = None


class BookingStatusUpdate(BaseModel):
    status: Literal["pending", "confirmed", "paid", "cancelled", "completed"]
    manager_id: Optional[int] = Field(None, gt=0)
    notes: Optional[str] = None


class PaymentCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    payment_method: Literal["card_online", "office_cash", "bank_transfer"] = "card_online"


class ReviewCreate(BaseModel):
    tour_id: int = Field(..., gt=0)
    client_email: EmailStr
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=5, max_length=1000)