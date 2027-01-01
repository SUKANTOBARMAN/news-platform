"""
Cross-cutting service — SocialPost-কে "পোস্ট করা" সিমুলেট করে।

সততার নোট: এটা আসল Twitter/Facebook API কল করে না (কোনো OAuth ইন্টিগ্রেশন
এই স্ক্যাফোল্ডে নেই) -- শুধু status="posted" করে একটা fake external_post_id
বসিয়ে দেয়। প্রোডাকশনে এটা platform-নির্দিষ্ট SDK (tweepy, facebook-sdk)
দিয়ে আসল API কল করবে, এবং সাধারণত একটা background queue job হিসেবে চলবে।
"""
import uuid
from datetime import datetime, timezone

from app.models.integrity import SocialPost


def simulate_post_to_social(post: SocialPost) -> None:
    post.status = "posted"
    post.external_post_id = f"sim_{uuid.uuid4().hex[:12]}"
    post.posted_at = datetime.now(timezone.utc).replace(tzinfo=None)