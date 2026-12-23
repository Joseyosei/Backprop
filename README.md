# Backprop

A map of AI, data and technology courses, with curated career paths and sourced catalogue metadata.

**997 learning resources across 38 providers. 199 offer free learning access. 22 university programmes mapped.**

Includes **all 795 courses in DataCamp's public catalogue**, checked on 3 December 2026.
Browse `/?catalog=datacamp#courses`, filter by 40 technologies, or search by title and topic.
Results are paginated in groups of 48; filtering and search always cover the entire catalogue.

The import adds 788 courses and updates seven existing course records without changing their IDs,
preserving locally saved progress. Existing DataCamp tracks, the bundle and project idea remain separately
labelled and do not count toward the 795 individual courses. The FDE path remains a curated 12-resource sequence.

The public catalogue and its complete public search response both reported 795 courses. The signed-in
Learn page reported 744; these surfaces have different totals. All 48 course links inspected on the Learn
page were present in the public snapshot. No claim is made that every listing is available under every
account or plan. The snapshot contains public metadata only, with no account details or learning progress.

DataCamp's levels, technologies, topics, estimated durations and paid/free flags are preserved from its
catalogue. Two courses have no specified level. AI Tutor durations are shown separately when different.
Statements of accomplishment are labelled as completion awards, not professional certifications.
Subscription courses are not marked free just because a first chapter is free. AI Tutor credits and
external service costs may apply. Imported courses have factual topic notes and are not automatically
assigned to career tracks or presented as individually reviewed recommendations.

Every exam code verified by hand.

Most AI learning roadmaps still send people to exams that no longer exist. This one does not.

## Why this exists

Three things a general-purpose AI assistant structurally cannot do well, and that course
aggregators do not bother doing:

1. **Dated verification.** Models have knowledge cutoffs and will confidently name exams that
   retired months ago. Nearly every AI roadmap in circulation still points at Microsoft AI-102,
   AI-900 and DP-100, and the AWS ML Specialty. All four retired during 2026.
2. **True cost of a credential.** Nobody maps which certifications are free *including the
   proctored exam*, versus free training with a paid exam, versus paid everything.
3. **Degree overlap filtering.** Nothing takes "I am enrolled on this degree" and returns what is
   already redundant.

## Retired in 2026

| Code | Was | Status | Take instead |
|---|---|---|---|
| AI-900 | Azure AI Fundamentals | Retired 30 Jun 2026 | AI-901 |
| AI-102 | Azure AI Engineer Associate | Retired 30 Jun 2026 | AI-103 (new cert, not a rename) |
| DP-100 | Azure Data Scientist Associate | Retired 1 Jun 2026 | AI-300 |
| MLS-C01 | AWS ML Specialty | Last exam 31 Mar 2026 | AWS ML Engineer Associate |
| MLA-C01 | AWS ML Engineer Associate v1 | Last English exam 28 Sep 2026 | MLA-C02 |

## Hugging Face learning resources

Checked the official [Hugging Face Learn index](https://huggingface.co/learn) on 23 December 2026. All 13 listed offerings are represented, including the five newly added courses: Context, Training Agents, Robotics, ML for Games and ML for 3D. Existing IDs and progress remain intact. MCP and portfolio resources are separately retained. Browse `/courses?provider=hf#courses`. Learning materials are free to read; paid training jobs, external APIs, compute or hardware may apply, and certificates vary by course.

## Providers covered

DataCamp, Google, Coursera, Hugging Face, DeepLearning.AI, LangChain Academy, Harvard, Oracle,
LinkedIn Learning, AWS, Microsoft, NVIDIA, OpenAI, Anthropic, IBM, Rust, React, fast.ai, freeCodeCamp,
OWASP, Khan Academy and 3Blue1Brown, open-source and community resources, and university open
courseware (MIT, Stanford, Helsinki), Apple, Expo, The Odin Project, Django, Spring, MDN/Mozilla,
Design Gurus, PortSwigger, Linux Foundation and Cisco Networking Academy.

## Topics

Machine learning, LLMs and prompting, RAG and vector databases, AI agents, fine-tuning and evaluation,
MLOps and certifications, computer vision, ethics and governance, Python and data, portfolio and tooling,
systems and GPU, web and product, maths foundations, data engineering and SQL, AI security and
red-teaming, reinforcement learning, quantum computing, speech and audio, time series and forecasting,
career and interview, iOS and Android development, frontend, backend, system architecture and
design, and cybersecurity.

## Degree overlap

22 AI and data science master's programmes across the UK, US, China, Japan, South Korea and the UAE.
Pick yours and the course list marks what you are already being taught, so you only spend your own time
on the gap. 16 of the 22 have module lists read off the institution's own pages; the rest are marked
unverified and treated as estimates.

## Tracks

AI Engineer, ML Engineer, Data Scientist, MLOps and Platform, Research, Systems and GPU,
Product Builder, Complete Beginner, Forward Deployed Engineer (0 to 1), Mobile Apps, Backend,
Frontend, System Architecture & Design, and Security & Cybersecurity.

## App development, architecture and security

Added 26 resources checked on official pages on 4 December 2026, with 25 offering free learning
access. Existing React, Next.js, FastAPI and Full Stack Open IDs are reused in the new collections.

| Collection | Resources | Open directly |
|---|---:|---|
| Mobile apps: iOS & Android | 6 | `/?track=mobile#courses` |
| Backend development | 7 | `/?track=backend#courses` |
| Frontend development | 7 | `/?track=frontend#courses` |
| System architecture & design | 5 | `/?track=architecture#courses` |
| Security & cybersecurity | 6 | `/?track=cybersecurity#courses` |

Collections overlap: Full Stack Open appears in both frontend and backend. Native mobile courses
cover Apple/SwiftUI and Android/Kotlin; Flutter and React Native with Expo cover multiple platforms.
Backend choices include Django, Express, FastAPI, Spring and ASP.NET Core. Architecture covers
systems, databases, distributed systems, Azure and a paid interview course. Security includes
CS50, Cisco, PortSwigger, secure software development and Microsoft's identity fundamentals.

Each new listing distinguishes courses, tutorials and public university materials, with prerequisites,
source links, a check date, access costs and credential conditions. Missing provider levels or total
durations remain unspecified. Learning-order suggestions are Backprop guidance. Public university
archives do not include enrolment or credit; MIT 6.1800's 2026 lectures are not recorded. Course badges
and completion certificates are labelled separately from professional certification exams.
Progress is scoped to the selected collection and still uses the same local saved course IDs.

## Forward Deployed Engineer: 0 to 1

A seven-stage sequence of 12 official courses, tutorials and lectures, starting with Python and
Git and ending with a customer handoff. Customer discovery, SQL, APIs, full-stack development,
containers, RAG evaluation and optional infrastructure depth each have a suggested portfolio
milestone. These milestones are Backprop recommendations, not provider certification requirements.

Open `/?track=fde#courses` or select the FDE track. Progress uses the existing browser storage.
Each addition records its official sources, check date, prerequisites, access costs and certificate
conditions. Learning materials are free; hosted services, APIs and optional credentials can cost extra.
The new providers are GitHub, FastAPI, Docker, DataTalks.Club and Y Combinator.

## Structure

```
dist/index.html      the whole site, self-contained, no build step
universities.json    degree programmes and their module lists
dist/logo.svg        the mark
dist/vercel.json     headers and clean URLs
courses.json         the course database, the thing worth editing
data/datacamp-catalog.json  complete sanitized DataCamp metadata snapshot
import_datacamp.py    repeatable importer that preserves existing course IDs
build_data.py        historical import script (requires an external source file)
index.html           the page template (fetches courses.json in dev)
DEPLOY.md            deployment steps
```

## Maintaining it

See [MAINTENANCE.md](MAINTENANCE.md). The short version: nothing enters the data that was not read off
the provider's own pages, and `python3 verify.py` must pass before anything is committed.

```bash
python3 verify.py      # integrity check
python3 build_site.py  # rebuild dist/index.html
python3 tests/test_datacamp.py  # importer coverage and progress-ID checks
node tests/catalog_ui.test.cjs # filtering, pagination, progress and FDE rendering
```

## Run it locally

```bash
cd dist && python3 -m http.server 8000
```

Then open http://localhost:8000

## Deploy

Drag `dist/` onto [vercel.com/new](https://vercel.com/new), or:

```bash
npm i -g vercel && cd dist && vercel --prod
```

## Editing the course list

`courses.json` is the course database. `universities.json` holds the degree programmes.
Each course entry carries cost, hours, level, topic, track, whether a certificate is awarded, and a
written note. Curated entries explain their role; catalogue imports describe their listed subject.

Rules for an entry:

- Verify against the provider's own pages, not a third-party listicle
- Where a provider's marketing disagrees with its terms, the terms win
- Record the real cost, including whether the exam fee is separate
- Curated entries include an editorial note; catalogue imports must clearly identify their metadata source

To regenerate the DataCamp entries from the checked-in snapshot, run `python3 import_datacamp.py`.
To refresh, save the complete public DataCamp course search response locally, then run:

```bash
python3 import_datacamp.py --source /path/to/public-courses.json --checked-on YYYY-MM-DD
python3 verify.py
python3 build_site.py
```

The importer rejects partial results, private/non-course records, duplicate IDs/URLs/titles, unknown
topics and invalid metadata. Removed source IDs require review rather than silently dropping progress.
Only a whitelist of factual fields is retained; never commit raw signed-in pages or browser files.
Update page/README counts and the dated changelog after a refresh.

## No affiliate links

199 of the 997 resources offer free learning access. The ranking is not for sale.

## Changelog

See [CHANGELOG.md](CHANGELOG.md). Freshness is the whole point of this project, so every verification
pass is dated there.

## Licence

MIT for the code. The course data is factual information about third-party offerings, gathered from
official sources. Provider names and exam codes are used descriptively to identify their own courses.
Backprop is independent and not affiliated with, endorsed by, or sponsored by any provider listed.
