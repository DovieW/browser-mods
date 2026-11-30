const firstQuote = {
  text: "When in doubt, flail about",
  author: "Sean Goedecke",
  url: "https://www.seangoedecke.com/when-in-doubt-flail-about/",
};

const quotes = [
  firstQuote,
  {
    text: "Intelligence is unfinished.",
    author: "",
    url: "",
  },
];

export function quoteFor(date: Date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return quotes[Math.floor(day / 86_400_000) % quotes.length] ?? firstQuote;
}

export function nextLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}
