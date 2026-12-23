from fastapi import APIRouter

from app.preferences import (
    PreferencesUpdate,
    RuntimePreferences,
    read_preferences,
    update_preferences,
)

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("", response_model=RuntimePreferences)
def get_settings():
    return read_preferences()


@router.put("", response_model=RuntimePreferences)
@router.patch("", response_model=RuntimePreferences)
def save_settings(update: PreferencesUpdate):
    return update_preferences(update)
