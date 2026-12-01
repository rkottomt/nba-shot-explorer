# Project Reflection

## Q1. What was your process for completing this project?

I kicked things off by bouncing ideas around with Claude based on stuff I actually care about, like computer vision, basketball, and poker. I landed on the NBA Shot Explorer because I love basketball and wanted a project that mixed real data analysis with interactive visuals.

Before writing a single line of code, I had Claude draft a full spec. Reading through it, I caught a bunch of gaps right away: there was no CI setup, barely any testing, a few required files were missing, and it did not leave any room for me to actually write the core functions myself. I had Claude fix all of that before we moved on.

From there, I built it out piece by piece. First came the backend fundamentals, including data collection, the database, court classification, CI, and the API. Once that was solid, I moved to the frontend and added the shot chart, deployment, zone table, heatmap, zone highlighting, and compare mode. At every stage, I checked the output myself before letting Claude commit anything.

## Q2. What tools and strategies did you use?

My main setup was two separate instances of Claude Opus 5.5: Claude Chat for planning, architecture, and reviewing decisions, and Claude in the terminal for actual coding and testing. 

Overall, I stuck to a spec-driven agentic workflow similar to what we did in HW10. I made sure to write and vet a full spec before touching any code, and I broke the build into small, manageable chunks. I also told Claude to hold off on commits until I reviewed the diff, and I had it report its findings before jumping straight into a fix. On the technical side, I double-checked court coordinates before building any visualizations, kept my hands on the core functions and their design decisions, fact-checked the output against real NBA data and manual SQL queries, and ran automated tests through GitHub Actions on every push.

## Q3. Why did you choose these tools and strategies?

Splitting planning from implementation kept me in the driver's seat. It is way too easy to let an AI make every design call when you are moving fast, and I did not want that.

Working in small steps also saved me a lot of headaches. Whenever something broke, I knew right where to look instead of trying to untangle the whole app at once. The same went for checking real NBA data, since I did not want to just take the AI's word for it and end up with a nice-looking chart full of wrong numbers.

Finally, writing the core functions myself meant I actually understood how the stats are calculated and how shots get classified. Beyond just being good practice, I knew I would have to walk through the code and explain it during the oral exam.

## Q4. Where did the AI get things wrong, and how did you address them?

For NBA data collection, the original spec assumed that passing 0 for both player ID and team ID would pull every shot from the entire NBA. That blew up twice with HTTP 500 errors. When I pushed back, Claude admitted it had just guessed that would work without ever testing it. We tested pulling data for a single player and a single team, and both worked fine. From there, we pivoted to looping through all 30 teams separately for both the regular season and the playoffs, which got us all 233,633 shots cleanly.

For court zone classification, the first spec also got several court boundaries wrong. The corner three-point line, for instance, was cut off at 87.5 instead of 92.5, and the paint, free-throw line, and restricted area boundaries were off too. The tricky part was that the first version of the classifier still hit 99.61% agreement with the NBA's official labels, which technically passed our original 99% test threshold. Even though the tests were green, shots were still being misclassified. Once we dug into the edge cases and fixed the boundary math, agreement jumped to 100%. I bumped the test threshold up to 99.9% after that, since 99% was clearly too forgiving to catch real bugs. Both of these were good reminders that AI can sound completely confident while being subtly wrong, and nothing replaces testing against actual data.

## Q5. How would you have approached this project before taking 15-113?

Honestly, before 15-113, I probably would have thrown one massive prompt at an AI and asked it to build the whole thing in one shot. As long as the website loaded and looked decent, I would not have paid much attention to how the code was structured or whether it was actually tested.

Now I see why the upfront spec, smaller steps, and constant sanity checks matter so much. Setting up CI early also kept later features from quietly breaking earlier ones. Ironically, slowing down to do it properly let me build and deploy the core app in a single evening, and I actually understand how it works under the hood.

## Q6. What would you do if you had more time?

If I had a few more weeks to keep building this out, I would add multi-season support with a season selector, along with an option to normalize hexagon sizes in compare mode so comparing high-volume and low-volume shooters is actually fair visually. I would also add shareable URLs that preserve the selected players and chart filters, better mobile touchscreen support for tapping and hovering on zones, and free throw data with true shooting percentage (TS%) for a more complete scoring picture. On top of that, I would like to include richer filters like shot clock, game situation, and defender distance wherever the data is available, as well as a shot-quality model that estimates expected points from more than just x/y coordinates. That last one is what I would be most excited to build, because where a shot is taken only tells half the story of how tough it really was.