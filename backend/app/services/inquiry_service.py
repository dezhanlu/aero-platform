from typing import List, Optional
from app.repositories import inquiry_repo, product_repo


def list_inquiries() -> List[dict]:
    return inquiry_repo.fetch_inquiries()


def create_inquiry(payload: dict) -> dict:
    product = product_repo.fetch_product_by_id(payload["product_id"])
    if not product:
        raise ValueError(f"找不到產品編號 {payload['product_id']}")
    if not product.get("is_active", True):
        raise ValueError(f"產品 {payload['product_id']} 目前未上架，無法詢價")
    return inquiry_repo.insert_inquiry(payload)


def reply_inquiry(inquiry_id: int, status: str, admin_reply: str) -> Optional[dict]:
    return inquiry_repo.update_inquiry_reply(inquiry_id, status=status, admin_reply=admin_reply)
