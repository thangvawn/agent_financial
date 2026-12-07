from __future__ import annotations

import hashlib
from collections import defaultdict
from dataclasses import dataclass
from typing import Any

from risk_dashboard.modules.news_intelligence.domain.entities import NewsArticle
from risk_dashboard.modules.news_intelligence.domain.text import tokens

STOP_WORDS = {
    "the",
    "and",
    "for",
    "with",
    "from",
    "that",
    "this",
    "are",
    "was",
    "into",
    "over",
    "after",
    "amid",
    # Common Vietnamese connective words (stored accentless because tokens
    # are normalised before matching).
    "va",
    "cua",
    "cho",
    "voi",
    "tu",
    "trong",
    "khi",
    "sau",
    "truoc",
    "thi",
    "la",
    "duoc",
    "cac",
    "mot",
    "tang",
    "giam",
}


@dataclass
class NewsCluster:
    cluster_id: str
    lead_article: NewsArticle
    articles: list[NewsArticle]
    similarity_topic: str
    velocity: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "cluster_id": self.cluster_id,
            "lead_article": self.lead_article.to_dict(),
            "article_count": len(self.articles),
            "source_count": len({article.source_id for article in self.articles}),
            "category": self.lead_article.category,
            "sentiment": self.lead_article.sentiment,
            "impact": self.lead_article.impact,
            "velocity": self.velocity,
            "is_breaking": self.velocity == "fast" and self.lead_article.priority >= 4,
            "related_articles": [article.to_dict() for article in self.articles[1:5]],
            "similarity_topic": self.similarity_topic,
            # ── New fields ──
            "importance_score": max((a.importance_score for a in self.articles), default=0),
            "importance_label": self.lead_article.importance_label,
            "affected_markets": sorted(set(
                market for a in self.articles for market in a.affected_markets
            ))[:6],
            "cluster_summary": _cluster_summary(self),
        }


def cluster_articles(articles: list[NewsArticle], *, limit: int = 20) -> list[NewsCluster]:
    sorted_articles = sorted(articles, key=lambda item: (item.source_tier, -item.sort_ts))
    clusters: list[list[NewsArticle]] = []
    members: list[tuple[int, set[str]]] = []
    postings: dict[tuple[int, str], list[int]] = defaultdict(list)
    day_seconds = 24 * 3600

    for index, article in enumerate(sorted_articles):
        words = _tokens(article.headline)
        day = article.sort_ts // day_seconds
        # A positive Jaccard score requires a shared word. A 24h window only
        # touches this UTC day and its neighbours, even for articles out of order.
        candidates: set[int] = set()
        for word in words:
            for bucket in (day - 1, day, day + 1):
                candidates.update(postings.get((bucket, word), ()))
        chosen = len(clusters)
        for member_index in candidates:
            cluster_index, member_words = members[member_index]
            if cluster_index >= chosen:
                continue
            member = sorted_articles[member_index]
            if abs(article.sort_ts - member.sort_ts) > day_seconds:
                continue
            threshold = 0.22 if article.category == member.category else 0.32
            if _jaccard(words, member_words, min_threshold=threshold) >= threshold:
                chosen = cluster_index
                if chosen == 0:
                    break
        # When multiple clusters match, preserve the original first-cluster policy.
        if chosen == len(clusters):
            clusters.append([])
        clusters[chosen].append(article)
        members.append((chosen, words))
        for word in words:
            postings[day, word].append(index)

    output: list[NewsCluster] = []
    for cluster in clusters:
        ranked = sorted(cluster, key=lambda item: (-item.importance_score, item.source_tier, -item.priority, -item.sort_ts))
        output.append(
            NewsCluster(
                cluster_id=_cluster_id(ranked),
                lead_article=ranked[0],
                articles=ranked,
                similarity_topic=_topic_label(ranked[0].headline),
                velocity=_velocity(ranked),
            )
        )
    return sorted(output, key=lambda item: (item.lead_article.importance_score, len(item.articles), item.lead_article.priority, item.lead_article.sort_ts), reverse=True)[:limit]


def _tokens(text: str) -> set[str]:
    return {token for token in tokens(text) if len(token) > 2 and token not in STOP_WORDS}


def _jaccard(left: set[str], right: set[str], *, min_threshold: float = 0.0) -> float:
    len_l = len(left)
    len_r = len(right)
    if not len_l or not len_r:
        return 0.0
    if min_threshold > 0.0:
        smaller, larger = (len_l, len_r) if len_l <= len_r else (len_r, len_l)
        if smaller / larger < min_threshold:
            return 0.0
    inter = len(left & right)
    if not inter:
        return 0.0
    return inter / (len_l + len_r - inter)


def _cluster_id(articles: list[NewsArticle]) -> str:
    raw = "|".join(sorted(article.article_id for article in articles))
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def _topic_label(headline: str) -> str:
    # Counter plus lexical tie-break makes the label stable across Python
    # processes; set iteration previously caused topic labels to flicker.
    ranked = sorted(_tokens(headline))
    return " ".join(ranked[:4]) if ranked else "market update"


def _velocity(articles: list[NewsArticle]) -> str:
    if not articles:
        return "single"
    timestamps = sorted(article.sort_ts for article in articles)
    span_hours = (timestamps[-1] - timestamps[0]) / 3600
    if len(articles) >= 3 and (span_hours <= 6 or len(articles) >= 4 and span_hours <= 24):
        return "fast"
    if len(articles) >= 2 and span_hours <= 48:
        return "building"
    return "single"


def _cluster_summary(cluster: NewsCluster) -> str:
    """Generate a brief summary for the cluster."""
    article_count = len(cluster.articles)
    source_count = len({a.source_id for a in cluster.articles})
    lead = cluster.lead_article
    parts = [f"{article_count} bài từ {source_count} nguồn"]
    if lead.importance_label in ("critical", "high"):
        parts.append(f"importance: {lead.importance_label}")
    if lead.sentiment != "neutral":
        parts.append(f"sentiment: {lead.sentiment}")
    return " · ".join(parts)
