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
  {
    text: "You can just ask AI to do things",
    author: "Sean Goedecke",
    url: "https://www.seangoedecke.com/you-can-just-ask-ai-to-do-things/",
  },
  {
    text: "Just pick the smarter model",
    author: "Sean Goedecke",
    url: "https://www.seangoedecke.com/just-pick-the-smarter-model/",
  },
  {
    text: "AI as Normal Technology",
    author: "Arvind Narayanan and Sayash Kapoor",
    url: "https://knightcolumbia.org/content/ai-as-normal-technology",
  },
  { text: "Still learning.", author: "", url: "" },
  { text: "Stay curious.", author: "", url: "" },
  { text: "Better questions.", author: "", url: "" },
  { text: "The machine learned to dream.", author: "", url: "" },
  { text: "The model is never finished.", author: "", url: "" },
  { text: "What will it want?", author: "", url: "" },
  {
    text: "Elegance and intelligence can pull in opposite directions.",
    author: "Adapted from Sean Goedecke",
    url: "https://www.seangoedecke.com/elegance-and-intelligence-are-anticorrelated/",
  },
  {
    text: "What requirements don’t you have?",
    author: "Sean Goedecke",
    url: "https://www.seangoedecke.com/what-requirements-dont-you-have/",
  },
  {
    text: "Reality has a surprising amount of detail",
    author: "John Salvatier",
    url: "https://johnsalvatier.org/blog/2017/reality-has-a-surprising-amount-of-detail",
  },
  {
    text: "Attention Is All You Need",
    author: "Ashish Vaswani and coauthors",
    url: "https://arxiv.org/abs/1706.03762",
  },
  {
    text: "Attention is your scarcest resource",
    author: "Ben Kuhn",
    url: "https://www.benkuhn.net/attention/",
  },
  {
    text: "Things that used to be hard and are now easy",
    author: "Julia Evans",
    url: "https://jvns.ca/blog/2022/02/20/things-that-used-to-be-hard-and-are-now-easy/",
  },
  {
    text: "You have to beat the models at something",
    author: "Sean Goedecke",
    url: "https://www.seangoedecke.com/you-have-to-beat-the-models-at-something/",
  },
  {
    text: "Asking questions is a superpower",
    author: "Julia Evans",
    url: "https://jvns.ca/blog/2014/06/13/asking-questions-is-a-superpower/",
  },
  {
    text: "Nobody here writes code by hand any more",
    author: "Grigory Sapunov",
    url: "https://gonzoml.substack.com/p/nobody-here-writes-code-by-hand-any",
  },
  {
    text: "Choose Boring Technology",
    author: "Dan McKinley",
    url: "https://mcfunley.com/choose-boring-technology",
  },
  {
    text: "The last invention.",
    author: "Adapted from I. J. Good",
    url: "https://gwern.net/doc/ai/1966-good.pdf#page=3",
  },
];

export function quoteFor(date: Date) {
  return quotes[localDayNumber(date) % quotes.length] ?? firstQuote;
}

export function localDayNumber(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  );
}

export function nextLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}
