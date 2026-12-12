# Study protocol: settling the seven open statements

Seven statements in the ledger are marked `sorry`. They are claims about people, and only people can settle them. This page says how to run the test. The thresholds are fixed in [02-success-criteria.md](02-success-criteria.md) and must not be changed after any answers have been seen.

Nothing here has been run. No answer has been collected, and none has been simulated.

## Who is needed

| Group | How many | Used for |
| --- | --- | --- |
| Non-mathematicians who see the page | 30 or more who start at 3 or higher on the worry question (expect to recruit about 45) | C1, C2, C3, C5 |
| Non-mathematicians who read the news summary instead | the same number | C3, as the comparison |
| Mathematicians who welcome AI in mathematics | 10 or more | C4 |
| Mathematicians who are troubled by AI in mathematics | 10 or more | C4 |

Decide who gets the page and who gets the summary by coin toss, one person at a time. Do not choose.

People who already follow AI news closely, friends who know what answer you hope for, and anyone who helped build the page will bias the result. Recruit strangers where you can, and tell everyone that honest answers, including unimpressed ones, are what is wanted.

## Consent

Tell each person, before they start: what the page is, that it takes about fifteen minutes, that their answers will be combined with others' and published without names, and that they can stop at any time. Do not collect names, email addresses or anything else that identifies a person in the answers file. If you run this through a university, a school or an employer, ask whether it needs ethical review first.

## The page arm

Send this message:

> I'm testing a web page and would like your honest reaction. It takes about 15 minutes. Open this link on your phone or computer: https://cgbarlow.github.io/avocado-troll/#study . It opens on four questions. Answer them before you look at anything else. Then press "Start again" and go through the six rooms with "Next". In any room, "Go deeper" shows more, with things to try. In the last room there are ten more questions and a "Copy my answers" button. Paste what it copies into a reply to me. There are no right answers, and nothing is sent anywhere by the page itself.

What comes back is a short block of text like this:

```json
{"page": "wild-and-exact", "version": 6, "group": "reader", "pre_first": true,
 "checks_completed": {"rung1": true, "rung2": true, "rung3": false},
 "tasks_right": {"lights": true, "voices": false, "ceiling": false},
 "pre_worry": 4, "pre_hope": 2, "pre_overall": 2, "post_surprise": 4,
 "post_worry": 3, "post_hope": 3, "post_overall": 3, "post_agree": 4, "post_share": 4,
 "post_learn": null, "post_show": null,
 "sentence": "I checked that three different inputs gave the same output.", "why": null}
```

The link must end in `#study`. That is what puts the four "before" questions first: without it the page opens on its first picture, and the questions are only met in the last room. `pre_first` is filled in by the page. It is true only if all three "before" scales were answered before any room was left, and `tools/study_analyze.py` leaves a row out of C3 unless it is. Answers of version 5 or earlier have no `pre_first` and cannot count toward C3.

`checks_completed` is filled in by the page: a rung counts once its check has passed on the visitor's device.

## The comparison arm

Send this message, which contains the summary and the questions. It is written to be accurate and neutral, at about the same length as a short news item.

> I'm testing how people react to a piece of news and would like your honest reaction. It takes about 5 minutes.
>
> **First, three questions.** Answer each with a number from 1 to 5.
> A. "I worry people will not be able to tell when AI is wrong." (1 strongly disagree, 5 strongly agree)
> B. "I feel hopeful about what AI could do for people." (1 strongly disagree, 5 strongly agree)
> C. "Overall, AI makes me feel" (1 mostly afraid, 5 mostly hopeful)
>
> **Now please read this.**
> In 2026, AI systems helped solve several famous mathematical problems. In July, the mathematician Levent Alpöge, working with the AI system Claude, showed that a conjecture from 1939, known as the Jacobian conjecture, is false. In August, he and two colleagues, again working with Claude, built a mathematical object called a Hadamard matrix of a size that had been missing for decades. In November, he announced a proof of the Riemann hypothesis, a problem from 1859 that many regard as the most important open problem in mathematics.
> The Riemann proof is more than 17 million lines long and is written in a language that lets computers check every step. Several independent checking programs have accepted it, and the organisations that maintain the language say they have full confidence that it is correct. No mathematician has yet read the whole proof, and there is no paper explaining it. Mathematicians say that understanding why it works will take years. Some are excited. Others say something has been lost when a machine finds a proof that people cannot follow.
>
> **Last, the same three questions again**, A, B and C, with a number from 1 to 5 each.

Record each reply as one line:

```json
{"group": "reader", "arm": "news", "pre_worry": 4, "pre_hope": 2, "pre_overall": 3, "post_worry": 4, "post_hope": 2, "post_overall": 3}
```

## Mathematicians (C4)

Send the page-arm message. In the first question they choose "I welcome AI in mathematics" or "I am troubled by AI in mathematics". The two questions that matter for C4 are "I agree with this page's central claim" and "I would share this with a colleague who disagrees with me about AI".

## Young visitors (C6)

C6 is the statement that young people are drawn in, learn, and want more. It is settled by visitors aged 12 to 16, and it has rules of its own, because they are children.

- **A parent or guardian decides, and sends the answers.** Ask the parent or guardian, never the young person. Tell them what the page is, that it takes fifteen minutes to an hour, that nothing is sent anywhere by the page, and that they may read every answer before deciding whether to send it. The young person may stop at any time, and may decline even if the adult agreed.
- **No name, no age, no school, no place.** The page records an age band ("12 to 16") and never an age. Do not add anything that could identify a young person to the answers file, and do not keep the message the answers arrived in.
- **No free text beyond two sentences.** The page asks "In one sentence, what did you check?" and "In one sentence, why does it matter?". Read both before the row goes in the file. If either names a person or a place, leave that sentence out.
- **Unaided.** The adult opens the page and steps back. No hints on the tasks.
- **No reward that depends on the answers.**
- **Do not recruit through this repository.** Its owner's family is not part of the published record, and no row may be traceable to any family.

The young person chooses "I am 12 to 16, and a parent or guardian has agreed to this" in room six. The parent or guardian sends what "Copy my answers" gives. Whoever runs the study adds `"guardian_consent": true` to each such row. A row without it is not counted, and the scorer reports how many were left out.

Someone who began and sent nothing did not reach room six. For each, add a row holding only the group, the consent and `"reached_room_six": false`. A row copied from the page counts as having reached room six: the questions are only there.

The threshold, fixed before any answer: at least 10 such visitors; at least 80% reach room six; at least 60% get one "Try it yourself" right (the page records which, in `tasks_right`); and the median answer to "This made me want to learn more mathematics" is 4 of 5 or more.

## People who choose what galleries show (C7)

C7 is settled by people who select or build exhibits for a public gallery, museum or science centre. Show it running full screen, on a wall or a large screen if you can, and say nothing about it first. They choose "I choose or build what a gallery, museum or science centre shows" in room six and send their answers themselves. Threshold: at least 3 such people, and a median of 4 of 5 or more on "I would show this to our visitors". Three people is a small number. It can show interest. It cannot show that a gallery would take it.

## Why it matters (read, never scored)

Everyone is asked "In one sentence, why does it matter?". The answers are read and reported as they were given. No threshold uses them, and the scorer does not read them.

## Two weeks later (C5)

Ask everyone in the page arm one question:

> Two weeks ago you tried a page about checking results that AI found. Since then, have you asked an AI for an answer you could check, or checked one, because of it? Yes or no is fine.

## Putting the answers together

1. Put every reply in one file, `answers.jsonl`, one person per line.
2. To each page-arm line add `"arm": "page"`. Read the person's sentence and add `"sentence_correct": true` or `false`. A sentence is correct if it describes, in the person's own words, something the page actually had them check (three inputs giving one output; every pair of rows matching in half their cells; a number staying under Robin's limit; and so on). Have two people rate the sentences separately if you can, and report how often they agreed.
3. After two weeks add `"followup": "yes"`, `"no"`, or `null` for people you could not reach.
4. Run `python3 tools/study_analyze.py answers.jsonl`. It prints each criterion, whether the sample was large enough, and the verdict under the rule fixed in advance.

The script applies the backfire rule: if worry rose by 0.25 or more, or overall feeling fell by 0.25 or more, among the page-arm people who began worried, the hypothesis is not supported, whatever else the numbers say.

## Reporting

Publish the answers file with the result, whatever the result is. Then, and only then, edit `proof/ledger.json`: change the status of each settled leaf from `sorry` to `measured` and add the file's name and SHA-256. A leaf whose threshold was missed stays in the ledger with its result recorded. `./verify` counts whatever remains as `sorry`.

## What this study cannot show

- It measures reactions minutes after reading, plus one question two weeks later. It says nothing about lasting change.
- Thirty people are enough to see a large effect and too few to see a small one. A miss on a threshold with thirty people is weak evidence either way.
- People who agree to test a web page about AI are not a sample of the public.
- C4 measures whether two small groups of mathematicians both endorse one page. The prompt's phrase is "unify the global community of mathematicians", which no study of this size can establish.
