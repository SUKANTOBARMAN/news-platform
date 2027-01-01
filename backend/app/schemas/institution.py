from pydantic import BaseModel


class InstitutionTypeOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    sort_order: int


class InstitutionTypeCreate(BaseModel):
    name: str
    slug: str
    sort_order: int = 0


class InstitutionTypeUpdate(BaseModel):
    name: str | None = None
    sort_order: int | None = None


class InstitutionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    institution_type_id: int
    district: str | None = None
    is_active: bool


class InstitutionCreate(BaseModel):
    name: str
    slug: str
    institution_type_id: int
    district: str | None = None


class InstitutionUpdate(BaseModel):
    name: str | None = None
    institution_type_id: int | None = None
    district: str | None = None
    is_active: bool | None = None
