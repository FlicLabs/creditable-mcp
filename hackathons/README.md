# Offline hackathon scorecard

[Download the single HTML file](https://raw.githubusercontent.com/FlicLabs/creditable-mcp/main/hackathons/judging.html) and open it in a browser. If the browser displays the source code, save it as `judging.html` first. A laptop, a roster of project codes and three independent judges per project are enough. No install, account or server is required. The file works without an internet connection.

The tool keeps scores in memory. **Export JSON before closing or reloading.** The downloaded file contains unencrypted judging notes. Keep it in a private folder outside the repository. Use a different code for each project and judge. Hold the key to those codes separately. Keep founder names, emails, decks, invitation codes, credentials and application references out of the tool.

## Try a two-project panel

1. Choose **Try a practice panel**. You can also download [the practice roster](practice.json) and choose **Import JSON** in a blank copy. This is a fictional event with two project codes and no saved reviews.
2. In **Score**, choose P01 and enter judge code J01. Rate impact 5, working demo 4, user learning 3, execution 2 and collaboration 1. Record an observation in your own words. The tool shows 70 out of 100.
3. Save the score and export JSON. In a fresh copy, import the roster and then your score. P01 still needs two independent reviews. Importing the same file again leaves the count unchanged.
4. Try a recusal under J02. It records a conflict without any score or explanation. Assign another judge. Start a new event in a clean window when you finish practicing.

## Plan assignments before scoring

1. Create an event. Enter the project count and choose **Generate codes** to assign P01 through P250 as needed. You can instead add individually chosen project codes. Keep the key to the codes private.
2. Enter the number of available judges (3–100) and minutes per independent review (1–120). Judges get codes from J01 to J100. In **Excluded pairs**, enter a project and judge code on each line, such as `P01 J02`. Omit reasons. The planner stops if any project has fewer than three available judges.
3. Choose **Plan assignments**. Projects with fewer available judges go first. The planner picks the three eligible judges with the lightest current workload and rotates the starting point for ties. Exclusions can cause uneven workloads. This is a suggested assignment for independently reviewed demos. It does not coordinate simultaneous live presentations or certify independence.
4. Check every assignment. Download **Assignments CSV** for the chair, then **Export JSON** for the blank roster. Excluded pairs are not exported, but the schedule could indirectly reveal them. Give each judge only their own assignments, the empty roster and a clean tool. The scoring JSON preserves the roster and reviews, without assignments or exclusions. Check judge codes against the chair’s assignment sheet during reconciliation.

For 12 projects, three reviews each and ten minutes per recorded demo, allow six hours of judge time. With four judges and no conflicts, each judge has nine reviews or 90 minutes. Add time for breaks and panel review. Export the schedule before scoring. The planner becomes unavailable once any review is recorded.

## Run a real panel

- **Before the event**, publish the rubric, how ties are resolved, how conflicts are handled and who can see the notes. Check that the fixed scoring weights below match your event. Confirm eligibility and permissions separately.
- **At the cutoff**, choose a track, create a unique event code and add all eligible project codes. Export a blank roster. Work with one event and one track per file. Share the same blank roster with every judge and assign unique judge codes. Up to 250 projects fit in a roster.
- **During scoring**, each judge opens their own local copy, imports the blank roster, records observations and exports a separate JSON file privately. Never distribute other judges’ scores during independent review.
- **For the panel**, import the original roster followed by each judge file. Check for missing scores, conflicts, ties and large spreads. A score spread of 25 points or more flags a project for discussion. Verify the identity and independence of the judges yourself.
- **After review**, keep the combined JSON in a private location and reopen a copy to confirm the scores. The CSV omits evidence notes and still contains project and judge codes. Share it only with authorized people. A correction needs the judge’s approval. Keep earlier versions separately for review.

## Rubric

Rate each dimension from 0 for no evidence to 5 for strong, reproducible evidence. Multiply the rating by the weight and divide by five. Add the contributions to obtain an individual score. The panel score is the mean of three valid scores. Recusals do not count toward the mean.

| Dimension | Weight | Evidence to look for |
| --- | ---: | --- |
| Impact | 30% | A concrete change for a user |
| Working demo | 25% | The user completes the task and the builder can show how it fails |
| User learning | 20% | The builder changes the work after a test |
| Execution | 15% | New work during the event is distinguishable from earlier work |
| Collaboration | 10% | A useful test, handoff or contribution to a peer. Solo builders qualify |

The tool cannot choose a winner, issue a prize, verify eligibility or contact someone. Different files for the same judge and project stop the merge for manual review. A different event, track, roster or fourth score also stops the merge. Keep your source files.

## For builders

Use [three practice prompts](https://creditable.vc/hackathons) or [prepare a handoff after a hackathon](https://creditable.vc/guide/hackathon-project-after-deadline). A builder can independently [submit an idea, app or skill for review](https://creditable.vc/apply) and opt into event updates. Never submit a judging file with an application.

Creditable is collecting interest. Registration is closed. The proposed event prize is an offer of the existing 7% equity partnership subject to a separate signed agreement. A winning team can decline. The agreement would cover a funded $200/month AI plan, the builder network and help with eligible credits. Providers decide eligibility and amounts. There is no cash prize. The scorecard is free to use independently.

## Check the files

Run `node --test hackathons/scorecard.test.mjs` from the repository root with Node.js 22 or newer. The tests use built-in modules and local files only. The [repository license](../LICENSE) covers this tool.
