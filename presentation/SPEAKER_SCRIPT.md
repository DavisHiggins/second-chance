# SecondChance: speaker script

Seven slides, 626 words, about 4:19 at a calm 145 words a minute, inside the five minute limit. This is word for word the text in the deck's speaker notes (`SecondChance_Final_Presentation.pptx`).

## Before you start

- **Give people time to scan.** On slide 1, pause for about three seconds after "Scan this code". The same code opens https://secondc.vercel.app from the top-right corner of slides 2 to 6 and is large on slide 7, so anyone who misses it can scan later.
- **Italic notes in parentheses** say where to point. Don't read them out loud.
- **Running behind?** On slide 4, say the practice run in one line: "A practice run on nine years of Austin's data taught us to count transfers correctly and to check the percentages, not just the ranking."
- **Suggested split:** one speaker for slides 1 and 2, one for 3 and 4, one for 5 and 6, one for 7.

| Slide | Topic | Time | Done by |
|---|---|---|---|
| 1 | Title and team | 23 s | 0:23 |
| 2 | The problem and who it helps | 34 s | 0:57 |
| 3 | What already exists | 37 s | 1:34 |
| 4 | How we built it: the data | 46 s | 2:20 |
| 5 | How we built it: the model and results | 46 s | 3:06 |
| 6 | The website | 34 s | 3:40 |
| 7 | Limitations and the big picture | 39 s | 4:19 |

## Slide 1: Title and team

About 23 seconds, done by 0:23.

Hi everyone. We're Davis, Bennett, Seth and Hunter, and this is SecondChance. It predicts which shelter animals are likely to wait the longest for a home, so staff know who to help first. *(point to the QR card; pause about three seconds after this sentence)* Scan this code to open the live site on your phone and follow along. It stays in the top corner of every slide.

## Slide 2: The problem and who it helps

About 34 seconds, done by 0:57.

Here's the problem. Shelters have more animals than staff hours, so the quiet ones get noticed last. *(point to the two numbers)* Right now, Austin's shelter has 965 cats and dogs, and 421 of them have already waited more than 60 days.

*(point to the list)* We built SecondChance for four groups. Staff and volunteers need to know who to help first. Shelter leaders need to see pressure building early. Foster and rescue partners need a short list to act on. And the animals need help before the wait gets long.

## Slide 3: What already exists

About 37 seconds, done by 1:34.

So what's already out there? *(point to the first three columns)* Shelter software, like the ShelterBuddy system Austin uses, shows each animal but only reports on the past. National dashboards only show totals. And research studies predict wait times, but only once.

*(point to the highlighted column)* SecondChance is the only one that does all three: it shows each animal in care today, predicts who will wait longest, and turns that into a weekly plan. *(point to the bottom row)* It also never counts a still-waiting animal as a no, it's tested on months it never saw, and a score can only ever add help.

## Slide 4: How we built it: the data

About 46 seconds, done by 2:20.

Here's how we built it. *(top box)* We started with a practice run on Austin's nine-year archive: almost 137,000 stays. The usual method treats a transferred animal as still waiting, so it said 57 percent were adopted in 30 days. The truth was 33. And after 2020, the ranking held up but the percentages drifted, so we check both.

*(the five cards, then the timeline)* Then we rebuilt on Austin's live data in five steps. Collect about 40,000 public records. Match each arrival to its outcome. Ask two questions: still there on day 60, and adopted by day 30? Use only the 71 clues known on arrival. And split by time: learn from older months, test on the newest.

## Slide 5: How we built it: the model and results

About 46 seconds, done by 3:06.

*(steps 6 to 8)* Next, we trained a decision-tree model called LightGBM for each question, kept the best of nine settings, and calibrated it, so 30 percent really means about 30 in 100. We tested it once, on 3,417 newer stays it had never seen.

*(the big 6.6x and the bars)* The headline: of the 50 animals it flagged first, 68 percent really waited past 60 days. A random 50 gets about 10 percent, so that's 6.6 times better than chance. *(the three numbers)* Ranking accuracy was 0.72 for long stays and 0.80 for adoptions, where a coin flip is 0.5, and its percentages were off by under 3 points. *(step 9 and the GitHub link)* Then it went live, and our code is public so anyone can rerun it.

## Slide 6: The website

About 34 seconds, done by 3:40.

*(point to the QR in the corner)* Here's the website, the same one on your phones. *(screenshot 1)* The dashboard shows the pattern: 965 animals in care and a typical 14-day wait to adoption. *(screenshot 2)* The list ranks every animal. Take Mae. When she arrived, the model gave her an 87 percent chance of waiting more than 60 days. She's on day 32, so there's still time, and the site suggests new photos. *(screenshot 3)* Then the planner turns the list into a week of work: 20 animals, six outreach channels, about 21 staff hours.

## Slide 7: Limitations and the big picture

About 39 seconds, done by 4:19.

*(left box)* It isn't perfect. It can't see behavior or photos, which are often why an animal waits. It's weaker for cats, and it relies on labels staff type in. It has only 18 months of data from one shelter, and it hasn't been tested inside a shelter yet. Next, we'd add photo quality and run a pilot.

*(right box)* So, the big picture: SecondChance spots the animals likely to wait longest on the day they arrive, so help reaches them sooner. Its top picks were 6.6 times better than chance. Thank you, we're happy to take questions.

## If they ask

- **Why not just sort by how long animals have already waited?** That only finds an animal after it has waited. Ours is made on the day it arrives, so help can start weeks earlier.
- **What does a ranking accuracy of 0.72 mean?** Pick one animal that stayed past 60 days and one that didn't. The model ranks the long-stayer higher 72% of the time. A coin flip would be 50%.
- **Could someone use this to decide which animals to euthanize?** It's built against that. A high score only ever adds help, scores are never shown publicly, and that rule is printed on every page that shows a score.
- **Would it work at another shelter?** The process would. The model should be retrained and re-tested on that shelter's own records first.
- **Can someone reproduce your results?** Yes. The code is public, and the README shows how to install it and rerun the training on the same public Austin data.
- **Is any private data involved?** No. Everything comes from the City of Austin's public open-data portal.
