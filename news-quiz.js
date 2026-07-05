(function() {
	"use strict";

	const NEWS_FEEDS = [
		"https://www.nhk.or.jp/rss/news/cat0.xml",
		"https://www.nhk.or.jp/rss/news/cat1.xml",
		"https://www.nhk.or.jp/rss/news/cat2.xml",
		"https://www.nhk.or.jp/rss/news/cat3.xml",
		"https://www.nhk.or.jp/rss/news/cat4.xml",
		"https://www.nhk.or.jp/rss/news/cat5.xml",
		"https://www.nhk.or.jp/rss/news/cat6.xml",
		"https://www.nhk.or.jp/rss/news/cat7.xml"
	];

	const GENERIC_WORDS = new Set([
		"ニュース",
		"速報",
		"写真",
		"動画",
		"更新",
		"発表",
		"明らか",
		"可能性",
		"影響",
		"見通し",
		"問題",
		"対応"
	]);

	let quizData = [];
	let currentQuestion = 0;
	let score = 0;

	function getQuizCount() {
		const value = Number(document.body.dataset.quizCount);
		return Number.isFinite(value) && value > 0 ? value : 5;
	}

	function shuffle(items) {
		for (let i = items.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[items[i], items[j]] = [items[j], items[i]];
		}
		return items;
	}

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

	function escapeRegExp(value) {
		return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}

	async function fetchFeedByAllOrigins(feedUrl) {
		const response = await fetch(
			"https://api.allorigins.win/raw?url=" + encodeURIComponent(feedUrl),
			{ cache: "no-store" }
		);

		if (!response.ok) {
			throw new Error("AllOrigins request failed");
		}

		const xmlText = await response.text();
		return parseRssXml(xmlText);
	}

	async function fetchFeedByRss2Json(feedUrl) {
		const response = await fetch(
			"https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl),
			{ cache: "no-store" }
		);

		if (!response.ok) {
			throw new Error("rss2json request failed");
		}

		const data = await response.json();
		return (data.items || []).map(function(item) {
			return {
				title: stripHtml(item.title),
				url: item.link,
				description: stripHtml(item.description),
				publishedAt: item.pubDate || "",
				source: data.feed && data.feed.title ? data.feed.title : "ニュース"
			};
		});
	}

	function parseRssXml(xmlText) {
		const xml = new DOMParser().parseFromString(xmlText, "text/xml");
		const channelTitle = xml.querySelector("channel > title");
		const source = channelTitle ? channelTitle.textContent.trim() : "ニュース";

		return Array.from(xml.querySelectorAll("item")).map(function(item) {
			const title = item.querySelector("title");
			const link = item.querySelector("link");
			const description = item.querySelector("description");
			const pubDate = item.querySelector("pubDate");

			return {
				title: title ? stripHtml(title.textContent) : "",
				url: link ? link.textContent.trim() : "",
				description: description ? stripHtml(description.textContent) : "",
				publishedAt: pubDate ? pubDate.textContent.trim() : "",
				source: source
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

	async function fetchNewsItems() {
		const settled = await Promise.allSettled(NEWS_FEEDS.map(fetchFeed));
		const items = settled
			.filter(function(result) {
				return result.status === "fulfilled";
			})
			.flatMap(function(result) {
				return result.value;
			})
			.filter(function(item) {
				return item.title && item.url;
			});

		const seen = new Set();
		return items.filter(function(item) {
			const key = item.title.replace(/\s+/g, "");
			if (seen.has(key)) {
				return false;
			}
			seen.add(key);
			return true;
		});
	}

	function extractAnswer(title) {
		const quoted = title.match(/[「『]([^」』]{2,14})[」』]/);
		if (quoted && !GENERIC_WORDS.has(quoted[1])) {
			return quoted[1];
		}

		const candidates = title
			.match(/[一-龠々ぁ-んァ-ヴーA-Za-z0-9]{2,14}/g) || [];

		return candidates
			.map(function(word) {
				return word.replace(/^[0-9]+/, "").replace(/[0-9]+$/, "");
			})
			.filter(function(word) {
				return word.length >= 2 && !GENERIC_WORDS.has(word);
			})
			.sort(function(a, b) {
				return b.length - a.length;
			})[0];
	}

	function makeQuestionText(title, answer) {
		const escapedTitle = escapeHtml(title);
		const pattern = new RegExp(escapeRegExp(escapeHtml(answer)));
		const blank = "<span class='blank'>" + "□".repeat(Math.min(answer.length, 8)) + "</span>";
		return "ニュース見出しの空欄に入る言葉はどれでしょう？<br>「" +
			escapedTitle.replace(pattern, blank) +
			"」";
	}

	function makeExplanation(item, answer) {
		const summary = item.description || item.title;
		const sourceText = item.source ? "（出典：" + item.source + "）" : "";
		return "見出しでは「" + answer + "」が重要語として使われています。" +
			(summary ? " 記事概要：" + summary : "") +
			sourceText;
	}

	function buildQuizItems(newsItems, count) {
		const answers = newsItems
			.map(function(item) {
				return extractAnswer(item.title);
			})
			.filter(Boolean);

		const backupChoices = ["政府", "国会", "日本", "米国", "経済", "市場", "企業", "東京都", "AI", "選挙"];

		return shuffle(newsItems.slice())
			.map(function(item) {
				const answer = extractAnswer(item.title);
				if (!answer) {
					return null;
				}

				const distractors = shuffle(answers.concat(backupChoices).filter(function(choice) {
					return choice !== answer && choice.length >= 2;
				}))
					.filter(function(choice, index, self) {
						return self.indexOf(choice) === index;
					})
					.slice(0, 3);

				if (distractors.length < 3) {
					return null;
				}

				return {
					title: item.title,
					question: makeQuestionText(item.title, answer),
					choices: shuffle([answer].concat(distractors)),
					answer: answer,
					explanation: makeExplanation(item, answer),
					url: item.url,
					source: item.source,
					publishedAt: item.publishedAt
				};
			})
			.filter(Boolean)
			.slice(0, count);
	}

	function setLoading(message) {
		document.getElementById("questionNumber").textContent = "";
		document.getElementById("newsTitle").textContent = "ニュースを取得中";
		document.getElementById("questionText").textContent = message;
		document.getElementById("choices").innerHTML = "";
		document.getElementById("answerBox").className = "alert mt-4 d-none";
		document.getElementById("nextBtn").classList.add("d-none");
	}

	function showError(message) {
		document.getElementById("newsTitle").textContent = "ニュースを取得できませんでした";
		document.getElementById("questionText").textContent = message;
		document.getElementById("choices").innerHTML =
			"<button class='btn btn-primary' onclick='location.reload()'>再読み込み</button>";
	}

	function showQuestion() {
		const quiz = quizData[currentQuestion];

		document.getElementById("questionNumber").textContent =
			(currentQuestion + 1) + " / " + quizData.length + " 問目";

		document.getElementById("newsTitle").textContent = quiz.title;
		document.getElementById("questionText").innerHTML = quiz.question;

		const choicesArea = document.getElementById("choices");
		choicesArea.innerHTML = "";

		quiz.choices.forEach(function(choice) {
			const button = document.createElement("button");
			button.className = "btn btn-outline-primary choice-btn";
			button.textContent = choice;
			button.onclick = function() {
				checkAnswer(choice);
			};
			choicesArea.appendChild(button);
		});

		document.getElementById("answerBox").className = "alert mt-4 d-none";
		document.getElementById("nextBtn").classList.add("d-none");
	}

	function checkAnswer(choice) {
		const quiz = quizData[currentQuestion];
		const answerBox = document.getElementById("answerBox");
		const answerResult = document.getElementById("answerResult");

		if (choice === quiz.answer) {
			score++;
			answerBox.className = "alert alert-success mt-4";
			answerResult.textContent = "正解！";
		} else {
			answerBox.className = "alert alert-danger mt-4";
			answerResult.textContent = "不正解。正解は「" + quiz.answer + "」です。";
		}

		document.getElementById("explanation").textContent = quiz.explanation;
		document.getElementById("nextBtn").classList.remove("d-none");

		document.querySelectorAll(".choice-btn").forEach(function(button) {
			button.disabled = true;
		});
	}

	function nextQuestion() {
		currentQuestion++;

		if (currentQuestion >= quizData.length) {
			showResult();
		} else {
			showQuestion();
		}
	}

	function showResult() {
		const rate = Math.round((score / quizData.length) * 100);

		document.getElementById("quizArea").classList.add("d-none");
		document.getElementById("resultArea").classList.remove("d-none");

		document.getElementById("scoreText").textContent =
			score + " / " + quizData.length + " 問 正解";

		const resultExplanations = document.getElementById("resultExplanations");
		resultExplanations.innerHTML = quizData.map(function(quiz, index) {
			return "<div class='border-top pt-3 mt-3'>" +
				"<p class='fw-bold mb-1'>" + (index + 1) + ". " + escapeHtml(quiz.title) + "</p>" +
				"<p class='mb-1'>答え：" + escapeHtml(quiz.answer) + "</p>" +
				"<p class='mb-2'>" + escapeHtml(quiz.explanation) + "</p>" +
				"<a href='" + escapeHtml(quiz.url) + "' target='_blank' rel='noopener noreferrer'>参考記事を開く</a>" +
			"</div>";
		}).join("");

		document.getElementById("rateText").textContent =
			"正答率：" + rate + "%";
	}

	async function startQuiz() {
		setLoading("最新ニュースを読み込んでいます。少しだけお待ちください。");

		try {
			const newsItems = await fetchNewsItems();
			quizData = buildQuizItems(newsItems, getQuizCount());

			if (quizData.length < getQuizCount()) {
				throw new Error("Not enough news items");
			}

			shuffle(quizData);
			showQuestion();
		} catch (error) {
			showError("ニュースAPIまたはRSSの取得に失敗しました。インターネット接続を確認して、もう一度読み込んでください。");
		}
	}

	window.nextQuestion = nextQuestion;
	window.startNewsQuiz = startQuiz;

	document.addEventListener("DOMContentLoaded", startQuiz);
})();
