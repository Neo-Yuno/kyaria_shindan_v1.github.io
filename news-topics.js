(function() {
	"use strict";

	const FEEDS = [
		"https://www.nhk.or.jp/rss/news/cat0.xml",
		"https://www.nhk.or.jp/rss/news/cat1.xml",
		"https://www.nhk.or.jp/rss/news/cat2.xml",
		"https://www.nhk.or.jp/rss/news/cat3.xml"
	];

	function stripHtml(value) {
		const element = document.createElement("div");
		element.innerHTML = value || "";
		return element.textContent.replace(/\s+/g, " ").trim();
	}

	function escapeHtml(value) {
		return String(value)
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;")
			.replace(/'/g, "&#39;");
	}

	async function fetchFeedByAllOrigins(feedUrl) {
		const response = await fetch(
			"https://api.allorigins.win/raw?url=" + encodeURIComponent(feedUrl),
			{ cache: "no-store" }
		);

		if (!response.ok) {
			throw new Error("Failed to fetch RSS");
		}

		const xmlText = await response.text();
		const xml = new DOMParser().parseFromString(xmlText, "text/xml");
		const source = xml.querySelector("channel > title");

		return Array.from(xml.querySelectorAll("item")).map(function(item) {
			return {
				title: stripHtml(item.querySelector("title") ? item.querySelector("title").textContent : ""),
				url: item.querySelector("link") ? item.querySelector("link").textContent.trim() : "",
				description: stripHtml(item.querySelector("description") ? item.querySelector("description").textContent : ""),
				source: source ? source.textContent.trim() : "ニュース"
			};
		});
	}

	async function fetchFeedByRss2Json(feedUrl) {
		const response = await fetch(
			"https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl),
			{ cache: "no-store" }
		);

		if (!response.ok) {
			throw new Error("Failed to fetch JSON RSS");
		}

		const data = await response.json();
		return (data.items || []).map(function(item) {
			return {
				title: stripHtml(item.title),
				url: item.link,
				description: stripHtml(item.description),
				source: data.feed && data.feed.title ? data.feed.title : "ニュース"
			};
		});
	}

	async function fetchFeed(feedUrl) {
		try {
			return await fetchFeedByRss2Json(feedUrl);
		} catch (error) {
			return fetchFeedByAllOrigins(feedUrl);
		}
	}

	function uniqueItems(items) {
		const seen = new Set();
		return items.filter(function(item) {
			const key = item.title.replace(/\s+/g, "");
			if (!item.title || !item.url || seen.has(key)) {
				return false;
			}
			seen.add(key);
			return true;
		});
	}

	function setAccordionItem(buttonSelector, bodySelector, item) {
		const button = document.querySelector(buttonSelector);
		const body = document.querySelector(bodySelector);

		if (!button || !body || !item) {
			return;
		}

		button.textContent = item.title;
		body.innerHTML =
			"<p class='mb-2'>" + escapeHtml(item.description) + "</p>" +
			"<p class='text-muted small mb-2'>出典：" + escapeHtml(item.source) + "</p>" +
			"<a href='" + escapeHtml(item.url) + "' target='_blank' rel='noopener noreferrer'>記事を読む</a>";
	}

	function showError() {
		document.querySelectorAll(".accordion-body").forEach(function(body) {
			body.textContent = "ニュースの取得に失敗しました。時間をおいて再読み込みしてください。";
		});
	}

	async function loadTopics() {
		try {
			const results = await Promise.all(FEEDS.map(fetchFeed));
			const items = uniqueItems(results.flat());
			const todayItems = items.slice(0, 3);
			const weekItems = items.slice(3, 6);

			setAccordionItem("[data-news-button='today-1']", "[data-news-body='today-1']", todayItems[0]);
			setAccordionItem("[data-news-button='today-2']", "[data-news-body='today-2']", todayItems[1]);
			setAccordionItem("[data-news-button='today-3']", "[data-news-body='today-3']", todayItems[2]);
			setAccordionItem("[data-news-button='week-1']", "[data-news-body='week-1']", weekItems[0]);
			setAccordionItem("[data-news-button='week-2']", "[data-news-body='week-2']", weekItems[1]);
			setAccordionItem("[data-news-button='week-3']", "[data-news-body='week-3']", weekItems[2]);
		} catch (error) {
			showError();
		}
	}

	document.addEventListener("DOMContentLoaded", loadTopics);
})();
