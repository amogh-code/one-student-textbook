# One-Student Textbook

A pop-up book about chance that adds and tears out its own pages as you answer.

**Read it: https://amogh-code.github.io/one-student-textbook/**

![The first page: a big blue paper bag on a pink pop-up page, under the words "Reach into the bag."](public/pictures/cover.jpg)

It goes from one bag of marbles to Bayes' theorem. When you get something wrong, it finds the question your answer is right for, shows you that one, then comes back to yours. Get things right and pages fly out of the book. In a run of 600 simulated readers it printed 429 different books, from 11 to 35 pages.

There is no AI service or language model in it. Everything runs in your browser.

## How it works

| Part | File | What it does |
|---|---|---|
| Questions that can go wrong | `src/engine/mind.ts`, `src/book/topics.ts` | Each question is a small program with forks: the right way, then the known wrong ways. Running every path gives every answer a reason. |
| The crowd | `src/engine/readers.ts` | 4,096 imaginary readers. Each answer re-weighs them. It also scores how much a question would reveal, so the book can pick the best numbers. |
| The editor | `src/engine/editor.ts` | Plans the pages still to come, again after every answer. |
| The paper | `src/app/stage.ts`, `src/app/paper.ts`, `src/app/batch.ts` | The 3D book: cut-out pieces on springs, bending pages, real shadows. Pieces of one shape are drawn together, and a slow device gets fewer pixels, not fewer frames. |
| The controls | `src/app/dock.ts` | Two sets: a paper number pad under your thumb on a phone, and typing, arrows and Enter on a laptop. |
| Your place | `src/app/keep.ts` | Only the seed and your answers are kept, on your device. The book is read again in a blink to get back to your page. |

## The site

| Page | What is on it |
|---|---|
| `index.html` | Home: what it is, three short films, one guess |
| `product.html` | The problem, what you do, all 11 ideas, what you get |
| `about.html` | Our take, and what it can't do |
| `made.html` | How it's made. The reader and the planner run live on this page |
| `play.html` | The book. `?page=bell` opens one idea alone, `?watch=Mei` watches one pretend reader |

`how.html` only sends old links on. Every film and screenshot is taken from the real book by `tools/pictures.mjs`.

## Does it work on real people?

The R package [pks](https://cran.r-project.org/package=pks) holds the typed answers of 504 people to 24 chance problems, collected by Pasquale Anselmi and Florian Wickelmaier at the University of Tübingen in 2010. `research/` rebuilds those problems from the same moves the book uses.

| Check | This method | Compared with |
|---|---|---|
| Wrong answers it can explain with a named idea | 52% of 1,547 | 17% if matches were luck |
| Will they get it right? Before seeing any answers (Brier score, lower is better) | 0.121 | 0.144, going by how many people get each one right |
| The same, after reading some of their answers | 0.078 | 0.089 |
| Guessing the exact wrong number, after reading some answers | 37% | **44%**, just naming the most common wrong answer |

The last row is a loss, and it is there on purpose. Predictions were scored on people the model had not been fitted to.

On simulated readers who only make the mistakes the book knows, it names the right one every time. That shows the question numbers are well chosen. It says nothing about real people.

## Limits

- No class or student has tested it, so there is no proof yet that it teaches better than a normal book.
- Some starting rates come from studies. The rest are guesses. `src/book/model.ts` marks which is which.
- Eleven ideas, English only.
- Tested in Chrome at laptop and phone sizes. Not yet on a real phone, in Safari or in Firefox.
- "About 20 minutes" is a guess. Nobody has been timed.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev        # http://localhost:4173
npm test           # answers recounted from scratch, every page, 200 random readers
npm run simulate   # 600 simulated readers
python3 research/get-data.py && npm run real   # the check on 504 people
node test/toys.mjs # presses everything on the site by mouse, touch and keyboard (needs Playwright and `npm run dev`)
```

The data set is not included here. The script fetches it from the package, which is under the GPL.

## Thanks

Fonts: Rammetto One and Andika, both under the SIL Open Font License. 3D: three.js, MIT.

Built by Amogh Sai Krishnan. MIT licence.
