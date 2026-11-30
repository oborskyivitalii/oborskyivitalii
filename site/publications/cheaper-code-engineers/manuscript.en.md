# Cheaper Code Does Not Automatically Mean Cheaper Engineers

*Why AI may make accountable engineering scarcer and more expensive, even as routine coding gets cheaper.*

Vitalii Oborskyi · 30 November 2026 · [vitaliioborskyi.ai](https://vitaliioborskyi.ai/)

AI speeds up individual work. In complex, high-consequence systems, though, someone still has to steer at the architecture level and step into the code when needed. The path to that expertise is not getting shorter, the entry-level rungs appear to be narrowing, and experienced engineers' judgment may erode if they stop practising. If these trends persist and verification does not become reliably automatic, accountable engineering will become scarcer and more expensive, even as routine coding gets cheaper.

That is my working thesis: a conditional forecast, not a measurement. Throughout, I separate what studies show from what I infer and what remains a hypothesis.

## 1. Is AI really why engineers are not being hired?

The world economy has been sluggish, and tech hiring has been weak as well. The IMF projects global growth slowing to 3.1% in 2026 [1], and the OECD expects a slowdown from 3.2% in 2025 to 2.9% in 2026 [2]. Since 2023 a second story has run alongside it: engineers, like several other professions, will soon be unnecessary because AI already does much of their work.

In February 2024, as reported by Tom's Hardware, Jensen Huang argued that the industry's job is to make computing such that nobody has to program, and that everybody is now a programmer because the programming language is human [3]. In January 2025, as reported by Windows Central, Mark Zuckerberg predicted that Meta and others would that year have an AI able to act as a mid-level engineer writing code [4]. On Salesforce's February 2025 earnings call Marc Benioff said: "we're not going to hire any new engineers this year", adding that productivity on engineering had risen by about 30 percent [5]. A month later, at the Council on Foreign Relations, Dario Amodei said: "we are not far from the world—I think we'll be there in three to six months—where AI is writing 90 percent of the code." [6]

The hiring data are consistent with that story. Indeed Hiring Lab found US software engineer postings down 49% in early 2025 compared with early 2020 [7]. The Crunchbase layoffs tracker counts more than 93,000 US tech layoffs in 2022, more than 191,000 in 2023, at least 95,667 in 2024 and around 127,000 in 2025 [8].

I will not claim that the narrative caused the cuts.

> **Competing explanations.** Higher interest rates ended cheap capital. Many companies over-hired in 2021–22 and then corrected. The general slowdown reduced demand. Indeed Hiring Lab reports that nearly half of the decline in tech postings came before ChatGPT launched [7]. AI is one factor among several, and the data do not isolate its share.

My claim is narrower, and it is an inference: the narrative shaped expectations: boards' about headcount, clients' about what software should cost and how fast it should arrive. Whatever caused the hiring stall, those expectations now steer strategy.

## 2. Cheaper code, costlier judgment: two prices, not one

When people say AI makes engineering cheaper, they usually mean one price: the cost of producing code. The second is the cost of accountable judgment: deciding what the system should do, whether a change is safe and how to recover when it fails.

Four quantities hide behind them: the marginal cost of generating code; the end-to-end cost of delivering, operating and recovering software; the number of engineering jobs; and an individual engineer's pay. A fall in the first does not imply a fall in the others. AI can cut unit cost while shifting cost into validation and operational risk, or cut total cost and headcount while a few engineers earn more.

Since the prices need not move together, I split the profession into three segments:

- **Routine implementation.** Well-specified changes in familiar code. AI helps most here, and prices are most likely to fall.
- **Product engineering.** Building and evolving features with moderate ambiguity and moderate consequences.
- **Accountable systems engineering and architecture.** Complex, long-lived, high-consequence systems where someone owns the outcome.

My thesis about rising cost applies to the third segment and says little about the first.

![Diagram: two prices across three segments of engineering work. The cost of generating code falls in all three. The price of accountable judgment may rise in all three. Judgment is a small share of routine implementation, a moderate share of product engineering and a large share of accountable systems engineering, so the total cost of the work likely falls, is mixed, or may rise across the three segments.](asset:fig02-two-prices)

Today's layoffs mix transition, macroeconomics, strategy and AI, and say little about where the market will settle. Over the next few years, layoffs may even create a surplus of senior engineers. The shortage I describe, if it comes, would arrive with a lag that I estimate at five to ten years, roughly how long it takes to grow the people who would fill it.

## 3. Does AI coding actually speed up delivery?

Where the task is small and clean, the gains are real. In Peng et al., developers asked to implement an HTTP server in JavaScript "completed the task 55.8% faster" with an AI assistant [9].

Field settings report a smaller effect, though the metrics differ. Cui et al. ran randomised trials with 4,867 developers at Microsoft, Accenture and a Fortune 100 firm and found "a 26.08% increase (SE: 10.3%) in completed tasks"; "less experienced developers had higher adoption rates and greater productivity gains." [10]

In large, mature codebases the picture can turn, at least in one small study. When METR had 16 experienced open-source developers work on 246 issues in repositories they knew well, tasks took 19% longer with AI, although the developers had expected a 24% speed-up and afterwards still believed they had been 20% faster [11]. METR's February 2026 update instead estimates speed-ups of 18% for the original developers and 4% for new ones, but both confidence intervals cross zero (−18%, CI −38% to +9%, and −4%, CI −15% to +9%; negative means faster) [11]. METR itself calls the new data "an unreliable signal" because many developers declined to take part if it meant working without AI.

At the level of delivery the gains shrink again. Demirer, Musolff and Yang find that gains in coding activity exceed gains in downstream output [12]. Across 655 firms, Chen and Stratton report that agent adoption is associated with 35.7% more opened PRs and 13.7% more resolved Jira issues (borderline significant), while submission-to-approval time rose by 56.1% [13].

![Table of reported effects: Peng et al. 55.8% faster on one small task; Cui et al. 26.08% more completed tasks; METR 19% slower in mature repositories; Chen and Stratton across 655 firms: 35.7% more opened pull requests, 13.7% more resolved issues (borderline significant), and submission-to-approval time 56.1% longer.](asset:fig03-task-to-delivery)

I described the mechanism in *The SDLC Is Out of Balance* [14]. Faster coding raises the load on review, integration, testing and shared understanding. If those stages stay as they are, the extra output waits in queues or reaches production with less scrutiny. The individual gets faster; the delivery system may not.

Faster, cheaper software therefore looks most realistic for a small team, a simple product, an MVP, a proof of concept or a hypothesis to test. That is my reading; none of these studies varies team size or product complexity directly. At scale, the data are mixed.

## 4. Systems are getting harder

Demand comes first: the systems we build are becoming harder to control, mainly because we increasingly delegate to software the runtime construction of a path to the user's goal. In *Thinking Systems: When the Controlled Object Changes* [15] I describe these as systems in which consequential runtime responsibilities depend partly on probabilistic model judgment. Part of their behaviour is selected during operation instead of specified in advance.

That changes the engineering object: the system reaches more states, verification gets harder, and a wrong runtime decision can hurt users and the organisation. With faster coding, these systems may also change faster.

Lisanne Bainbridge saw the pattern in industrial control four decades ago: "the more advanced a control system is, so the more crucial may be the contribution of the human operator." [16] Advanced automation may concentrate the need for skilled people on the hardest cases.

The spread is only partly measured. In McKinsey's 2026 survey, 40% of respondents from large organisations report scaling AI agents (in at least one function), up from 27% a year earlier [17]. Gartner forecasts that more than 40% of agentic AI projects will be cancelled by the end of 2027 over costs, unclear value or weak risk controls, a prediction rather than an outcome [18]. The Stanford AI Index counts a record 362 reported AI incidents in 2025, across all AI rather than agents alone [19]. I found no primary source on what incidents in agentic systems cost.

Regulation will also shape who carries responsibility, though slowly. For high-risk AI systems, the EU AI Act requires lifecycle risk management (Article 9), design that lets the system be "effectively overseen by natural persons" (Article 14), and appropriate accuracy, robustness and cybersecurity (Article 15) [20]. After the 2026 Omnibus amendment, these obligations are scheduled to apply from 2 December 2027 for Annex III systems and from 2 August 2028 for Annex I products [21]. The Cyber Resilience Act has required manufacturers to report actively exploited vulnerabilities and severe incidents since 11 September 2026 (early warning within 24 hours, full notification within 72), with its main obligations following from 11 December 2027 [22]. Neither law appears to name an engineering role; I infer that meeting them takes people who can understand and repair these systems.

## 5. Human in the loop means an expert in the loop

"Human in the loop" is often said as if any human will do. In software development I think it means more: to build complex, reliable systems with AI, the person operating it must remain a high-level expert, able to steer as an architect and, when needed, correct the direction down to the code.

The future expert engineer must understand code, as before. On top of that, they must know modern AI development platforms, including where those platforms fail, and have the architectural judgment to combine the two. The foundation stays and a new layer sits on top, which is why I argue that becoming an experienced architect gets harder, not easier. I have written separately about why verifying AI output is becoming the bottleneck in [AI, the Externalization of Reasoning, and the Verification Crisis](https://vitaliioborskyi.ai/articles/ai-verification-crisis.html).

All of this holds only as long as verification of complex systems cannot be reliably automated. If it can, much of the argument weakens. Even Amodei, in the same CFR talk, said the programmer still needs to specify the conditions and the design decisions [6].

When everyone has the same tools, engineers differ in judgment at four points:

1. **Before a prompt, framing the problem:** choosing consequential work and defining success.
2. **When output arrives, evaluating it critically:** catching plausible but wrong results.
3. **Before acting, assessing the system:** missing assumptions, interactions, failure modes, security, compliance and operational consequences.
4. **At the decision point, deciding accountably:** whether the evidence justifies integration, release, intervention or recovery.

An accelerated SDLC produces more changes to judge, and agentic systems add runtime decisions to what is judged. People and organisations delegate cognitive work and execution to agents but keep accountability for outcomes: agents draft, code, search and act within explicit limits, while choosing the problem, setting acceptance criteria, accepting risk, authorising release and recovering service stay with the accountable team.

Keeping accountability does not mean inspecting every agent action; at agent speed that control loop is not viable. Relief per task is not the same as supervision load across the system. In a CHI 2026 study of 60 participants on three Python tasks, Fan et al. found that pooled AI-assisted conditions cut reported workload by about 18.2 RAW-TLX points and completion time by 22%, while improving correctness, and verification load partly mediated stress and fatigue [23]. The system-level load is the number of outputs, approvals, exceptions and context switches per person. Narayanan and Feigh, studying people supervising multiple AI teammates in controlled tasks, linked interdependent agents to more reported monitoring effort and more trouble detecting less severe errors, while NASA-TLX workload differences were not statistically significant [24]. I infer that accountable engineers must design layered controls sized to human capacity: automated checks, independent signals, sampling, calibrated thresholds, escalation, stop authority and tested recovery.

## 6. How do software engineers become architects?

Building construction offers a contrast. An architect can design buildings without ever working as a builder, through professional education and then progressively harder design work.

Building architects do not lay bricks, but they spend years practising in their own medium. In the United States the usual route is a degree from an accredited architecture programme, 3,740 hours of documented experience under NCARB's Architectural Experience Program, at least half of it supervised by a licensed architect, and then the six-division Architect Registration Examination [25]. 

In software, the medium of design practice is code. A good software architect today often no longer writes code by hand. In my experience, though, they got there through years, often decades, of writing it, and that built their intuition for systems.

Research on expertise supports this in part. In interviews with 59 experienced Microsoft engineers by Li, Ko and Zhu [26], one engineer said the ability to spot problems "mostly just comes from experience". The informants believed that "engineers did not start their careers being great", and that "pain from mistakes was the best teacher." Baltes and Diehl, surveying 335 developers, describe expertise growing through "gradual improvements with many corrections and repetitions", and recommend that mentors recognise they are "an important source for feedback and motivation." [27] Rousseau and Stouten's integrative review finds that expertise develops through quality training and opportunities to practise, and that years of experience alone are an unreliable proxy [28]. AI makes explanations and instruction cheaper, but cheaper instruction is not practical expertise. My "years, often decades" stands for the diagnosis, trade-offs and mistakes those years usually contain; tenure is only a rough proxy.

Medicine and aviation both use simulation as a deliberate pathway, though only the medical evidence below measures outcomes. A meta-analysis by Cook et al. of 609 studies with 35,226 trainees found that, compared with no intervention, simulation training in the health professions is consistently associated with large effects on knowledge, skills and behaviours, and moderate effects on patient outcomes [29]. EASA describes flight simulation training devices as "an essential part of modern pilot training." [30] I know of no comparable, reliable mechanism for producing software architects; so far the profession has relied on years of hands-on work.

## 7. Ironies of automation: what happens when engineers stop practising

I see no evidence that AI shortens this path, and it may add problems. The first was described in the early 1980s.

In "Ironies of Automation", presented in September 1982 and published in *Automatica* in 1983, Bainbridge studied process operators whose work had been automated and who were left to monitor it [16]. She writes: "physical skills deteriorate when they are not used". Worse, "a formerly experienced operator who has been monitoring an automated process may now be an inexperienced one." The decay is not only manual, since "efficient retrieval of knowledge from longterm memory depends on frequency of use." Of the monitoring role itself she writes: "The human monitor has been given an impossible task."

Later studies are broadly consistent, with caveats. Casner et al. tested 16 airline pilots and found "instrument scanning and manual control skills to be mostly intact", while cognitive tasks such as navigation and recognising failures showed "more frequent and significant problems." [31] Lee et al., surveying 319 knowledge workers, found that "higher confidence in GenAI is associated with less critical thinking." [32] That is an association, not proof of cause. A preprint by Simkute et al. carries Bainbridge's argument over to generative AI, describing "a shift in users' roles from production to evaluation" and "a tendency for automation to make easy tasks easier and hard tasks harder." [33]

Applying this to software is my hypothesis. Bainbridge wrote about process operators, but the mechanism looks similar: architect-level engineers who stop looking at code may gradually lose the judgment that let them check it. I found no direct study of skill decay in experienced software engineers, so the idea remains open to testing.

## 8. Are entry-level engineering jobs disappearing?

The second problem sits in the supply chain: if juniors no longer need to write code, how will future architects learn? Bainbridge noted a version of this too: the automated systems of her time were monitored by former manual operators, "riding on their skills, which later generations of operators cannot be expected to have." [16]

The entry-level data point the same way, though most of them are not specific to engineers. The Stanford Digital Economy Lab's *Canaries in the Coal Mine?* (Brynjolfsson, Chandar and Chen, revised August 2026) finds that employment of 22–25-year-olds in AI-exposed occupations now stands about 19% below that of comparable peers in less-exposed occupations, with no comparable gap for experienced workers [34]. The study is descriptive. Closer to software, Westby, Modestino and Cheng (IZA, June 2026) find a relative decline of about 14–15% in junior versus senior US software developer postings around the ChatGPT-era change, with experience requirements rising within job titles [35]. Vacancies are not hires. SignalFire reports new-graduate hiring down about 65% at large tech companies and about 76% at early-stage startups compared with 2019, while senior and staff roles grow as a share of hiring [36]. Among US tech postings that state an experience requirement, Indeed finds the share asking for five or more years rose from 37% to 42% between Q2 2022 and Q2 2025 [7].

![Two panels. Left: new-graduate hiring is 35% of its 2019 level at large tech companies (down 65%) and 24% at early-stage startups (down 76%). Right: the share of US tech postings asking for five or more years of experience rose from 37% in Q2 2022 to 42% in Q2 2025.](asset:fig09-entry-narrowing)

Shen and Tamkin ran an Anthropic randomised trial in which 52 mostly junior engineers learned a new Python library [37]. The AI group scored 50% against 67% on the follow-up quiz, a 17-percentage-point gap (Cohen's d 0.738, p = 0.01), largest on debugging questions. The speed gain, about two minutes, was not statistically significant. Seven participants who used AI only for conceptual questions scored about 65%, a qualitative observation the authors do not present as causal.

There is counter-evidence. In an experiment with 673 IT apprentices, Brosch et al. found that AI raised performance on tasks outside formal training by 26–31 percentage points [38]. Cui et al., cited in chapter 3, likewise found larger gains and higher adoption among less experienced developers [10]. AI may widen what novices can attempt, though neither result measures what they learn.

So I would not say the entry is destroyed; it appears to be narrowing, and I infer that the juniors who are hired may build less of the debugging skill that later becomes architectural judgment. Mentoring is the weakest link in the evidence. In LeadDev's 2025 survey of 883 engineering leaders and practitioners, 38% agreed that AI tools have reduced the direct mentoring juniors receive from seniors, while 28% disagreed [39]. These are perceptions, not measurements. A peer-reviewed AIES 2026 paper by Yu and Moon, based on 14 interviews in South Korea, describes entry-level work being absorbed into senior engineers' AI workflows, leaving juniors with less productive struggle [40]. I found no large primary study that measures whether mentoring is actually declining.

## 9. Will senior engineers become scarcer and more expensive?

What follows is my synthesis: think of accountable senior engineers as a stock. It fills through promotion from mid-level roles and drains through retirement, attrition and moves into management. By my estimate, filling it takes five to ten years.

Two reinforcing loops could deepen a shortage. In the first, companies cut entry hiring, the lag hides the shortage, and the narrative looks right for years. In the second, fewer juniors means seniors get less mentoring practice, which weakens the pipeline further.

![Diagram: junior hiring feeds mid-level engineers, who are promoted into a stock of accountable senior engineers that drains through retirement, attrition and management. Filling the stock takes 5 to 10 years. Loop R1, the self-confirming narrative, keeps junior hiring low; loop R2, mentoring, thins the pipeline from junior to mid-level.](asset:fig11-stock-and-flow)

Scarcity alone would not raise pay. A premium needs the competence stack to grow while chances to practise shrink (supply), and firms to keep needing that expertise without a cheaper way to replace or reallocate it (demand).

Balancing forces exist too. A premium for scarce experts would fund training, AI could become an effective tutor and verification could be automated. Work could also move offshore, roles could be redefined, or businesses could build less custom software. So at least four outcomes stay plausible: scarce, well-paid accountable experts; polarisation, with execution commoditised and control and safety-critical roles at a premium; democratisation, as better tools weaken the premium; or reinvented training that eases scarcity.

![Two-by-two matrix of how hard verification is to automate against the health of the talent pipeline. Top right, hard verification and thinning pipeline: high cost, scarce well-paid accountable experts. Top left: reinvented training eases scarcity. Bottom left: democratisation as better tools weaken the premium. Bottom right: polarisation, routine execution commoditised and safety-critical control at a premium.](asset:fig14-four-futures)

So far the pay data show stratification rather than a general rise. Levels.fyi's 2025 report gives US median total compensation changes of +1.64% for Entry, +4.2% for Senior ($312,587), +7.52% for Staff ($457,500) and −6.58% for Principal [41]. Dice shows average tech pay up only 1.2% in 2024, alongside a 17.7% premium for professionals who design, develop or implement AI solutions over peers not doing AI work, a group that skews senior [42]. PwC reports a 62% average premium in posted wages for AI skills across all workers, not engineers alone [43]. In the same report, jobs PwC classes as "professionalised" by AI show 42% faster wage growth since 2021 than jobs "democratised" by AI, a comparison of growth rates rather than a premium [43]. A CEPR model calibrated on US occupational data for 2004–2025 suggests that when skilled labour is scarce, wages can decouple from productivity, though it is a calibrated model rather than a direct observation of engineering pay; it also predicts AI may shrink complexity premia for most workers [44].

![Bar chart of 2025 US median total compensation change by level: Entry +1.64%, Senior +4.2%, Staff +7.52%, Principal −6.58%.](asset:fig12-pay-by-level)

My reading is that routine work may be getting cheaper while accountable judgment starts to command more. Pay by level is only a proxy, since the data do not split pay by type of work, and falling Principal pay muddies the pattern. If the trends hold, demand for complex engineering would meet a shortage of people who can do it, and that work would cost more.

## 10. What would change my conclusion

Three developments would break my forecast.

The first is AI that genuinely shortens the path to expertise, so that juniors reach architectural judgment faster. The Anthropic study's small subgroup who used AI only for conceptual questions (chapter 8) hints this may be possible [37]. The second is mature automated verification of complex systems, which would reduce the need for expert intervention. The third is businesses choosing to build less custom software rather than pay more for it.

Meanwhile I would watch the share of juniors in hiring, the pay gap between levels and senior attrition.

Bainbridge also points to a remedy. One of her ironies is that "it is the most successful automated systems, with rare need for manual intervention, which may need the greatest investment in human operator training." [16] The places where AI coding works best may be exactly where we most need to invest in people.

If you are an engineer, keep practising by hand, especially debugging and reading unfamiliar code, and use AI to understand, not only to delegate. If you manage engineers, protect junior hiring and make mentoring part of the job rather than an extra. If you lead a company, judge AI savings over a horizon that includes the people you will need in ten years; I make the case against short-horizon cuts in [The AI Cost-Cutting Fallacy](https://vitaliioborskyi.ai/articles/ai-cost-cutting-fallacy.html).

Cheaper code may already be here for some work, but cheaper accountable engineers do not follow from it. Who in your organisation is growing the people who will be accountable for your systems in ten years?

## References

1. International Monetary Fund (2026). [World Economic Outlook, October 2026: Resilience Under Strain, Urgent Choices](https://www.imf.org/en/publications/weo/issues/2026/10/13/world-economic-outlook-october-2026). IMF, 13 October 2026. Macroeconomic projection (3.1% global growth in 2026, 3.4% in 2027); context for the slowdown, not evidence about AI.
2. OECD (2025). [OECD Economic Outlook, Volume 2025 Issue 2: General assessment of the macroeconomic situation](https://www.oecd.org/en/publications/2025/12/oecd-economic-outlook-volume-2025-issue-2_413f7d0a/full-report/general-assessment-of-the-macroeconomic-situation_981ac2bf.html). OECD, December 2025. Macroeconomic projection; context only.
3. Huang, J. (2024). [Remarks as reported by Tom's Hardware, February 2024](https://www.tomshardware.com/tech-industry/artificial-intelligence/jensen-huang-advises-against-learning-to-code-leave-it-up-to-ai). Narrative statement; secondary source, paraphrased.
4. Zuckerberg, M. (2025). [Remarks as reported by Windows Central, January 2025](https://www.windowscentral.com/software-apps/mark-zuckerberg-ai-engineers-might-claim-coding-jobs). Narrative statement; secondary source, paraphrased.
5. Benioff, M. (2025). [Salesforce Q4 FY2025 earnings call, 26 February 2025, as reported by The Register](https://www.theregister.com/2025/02/27/salesforce_misses_revenue_guidance/). Narrative statement; quotes checked against the call as reported by The Register and the official investor-relations PDF (tool-relayed).
6. Amodei, D. (2025). [CEO Speaker Series](https://www.cfr.org/event/ceo-speaker-series-dario-amodei-anthropic). Council on Foreign Relations, 10 March 2025, uncorrected transcript. Narrative statement.
7. Indeed Hiring Lab (2025). [The US tech hiring freeze continues](https://hiringlab.indeed.com/2025/07/30/the-us-tech-hiring-freeze-continues/); [Experience requirements have tightened amid the tech hiring freeze](https://hiringlab.indeed.com/2025/07/30/experience-requirements-have-tightened-amid-the-tech-hiring-freeze/). Indeed Hiring Lab, 30 July 2025. US postings data, not employment; includes pre-ChatGPT decline; experience shares are of postings that state an experience requirement.
8. Crunchbase (n.d.). [Tech Layoffs Tracker](https://news.crunchbase.com/layoffs/tech-layoffs/). Crunchbase News. Media tally of US tech layoffs (2025 given as "around 127,000"); not causal.
9. Peng, S. et al. (2023). [The Impact of AI on Developer Productivity](https://arxiv.org/abs/2302.06590). arXiv. Controlled experiment on a single small task.
10. Cui, K. Z., Demirer, M., Jaffe, S., Musolff, L., Peng, S., Salz, T. (2025). [The Effects of Generative AI on High-Skilled Work](https://doi.org/10.1287/mnsc.2025.00535). *Management Science*; working-paper version February 2025. Field RCTs with 4,867 developers; completed tasks, not delivery outcomes.
11. METR (2025, 2026). [Early-2025 AI and experienced open-source developers](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/); [update, February 2026](https://metr.org/blog/2026-02-24-uplift-update/). METR. RCT in mature repositories; small sample; update called an unreliable signal by METR.
12. Demirer, M., Musolff, L., Yang, L. (2026). [Writing Code vs. Shipping Code](https://www.nber.org/papers/w35275). NBER Working Paper 35275, May 2026, revised September 2026. Observational; activity gains exceed downstream output gains.
13. Chen & Stratton (2026). [Artificial Intelligence in the Firm: Bottlenecks in Software Production](https://fion.ac/jellyfish.pdf). Working paper, 19 November 2026 version. Observational delivery-level estimates across 655 firms.
14. Oborskyi, V. (2026). [The SDLC Is Out of Balance: Beyond the AI Code Review Bottleneck](https://vitaliioborskyi.ai/articles/the-sdlc-is-out-of-balance.html). vitaliioborskyi.ai. Author's mechanism of delivery-system imbalance.
15. Oborskyi, V. (n.d.). [Thinking Systems: When the Controlled Object Changes](https://vitaliioborskyi.ai/articles/thinking-systems.html). vitaliioborskyi.ai; also on [LinkedIn](https://www.linkedin.com/pulse/thinking-systems-when-controlled-object-changes-vitalii-oborskyi-6k4we) and [Generative AI](https://generativeai.pub/uncertainty-architecture-thinking-systems-when-the-controlled-object-changes-21275fe2f3db). Author's research on runtime model judgment.
16. Bainbridge, L. (1983). [Ironies of Automation](https://doi.org/10.1016/0005-1098(83)90046-8). *Automatica* 19(6), 775–779; presented September 1982; [full text (IFAC)](https://tc.ifac-control.org/4/1/newsletter/ironies-of-automation/@@download/file/Bainbridge1983_Automatica_Ironies%20of%20automation.pdf). Foundational analysis of process operators; transfer to software is the author's hypothesis.
17. McKinsey & Company (2026). [The state of AI in 2026: On the road to ROI](https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai). McKinsey, 25 August 2026; survey of 1,719 participants, fielded May–June 2026. Self-reported survey; "scaling" agents in at least one function, not organisation-wide.
18. Gartner (2025). [Gartner Predicts Over 40% of Agentic AI Projects Will Be Canceled by End of 2027](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027?id=106). Press release, 25 June 2025. Analyst forecast, not a measured outcome.
19. Stanford HAI (2026). [The 2026 AI Index Report: Responsible AI chapter](https://hai.stanford.edu/ai-index/2026-ai-index-report/responsible-ai). Stanford Institute for Human-Centered AI. Count of reported incidents across all AI, not agent-specific; no cost data.
20. European Commission (n.d.). AI Act Service Desk: [Article 9 (Risk management system)](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-9), [Article 14 (Human oversight)](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-14), [Article 15 (Accuracy, robustness and cybersecurity)](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-15), Regulation (EU) 2024/1689. Legal text of high-risk obligations; names no engineering role.
21. European Commission (2026). [AI Act: regulatory framework and timeline, as amended by the AI Omnibus](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai). Shaping Europe's digital future, accessed 30 November 2026. Application dates; high-risk obligations not yet applicable as of November 2026.
22. European Commission (2026). [The Cyber Resilience Act: summary of the legislative text](https://digital-strategy.ec.europa.eu/en/policies/cra-summary); [Reporting obligations](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting). Shaping Europe's digital future, accessed 30 November 2026. Regulation (EU) 2024/2847; reporting dates and main application date.
23. Fan et al. (2026). [When Help Hurts: Verification Load and Fatigue with AI Coding Assistants](https://doi.org/10.1145/3772318.3791176). CHI 2026. Experiment with 60 participants on three Python tasks; pooled AI conditions reduced RAW-TLX workload (about 18.2 points) and completion time (22%); finite tasks, not continuous multi-agent operations.
24. Narayanan & Feigh (2026). [Designing for Oversight: An Empirical Investigation of the Dual Impact of AI Dependency and Information Abstraction on Human Supervision in Decision-Making Teams](https://www.tandfonline.com/doi/full/10.1080/10447318.2026.2618568). *International Journal of Human–Computer Interaction* 42(18). Mixed-methods study, N = 80, supervising multiple AI teammates; NASA-TLX differences not statistically significant; controlled decision tasks, not a software workforce study.
25. NCARB (2025). [How to Become an Architect in the United States](https://www.ncarb.org/blog/how-to-become-architect-the-united-states); [How to Earn Your Architecture License](https://www.ncarb.org/become-architect/earn-license). NCARB, 2 December 2025. US licensing route; illustrates a structured pathway, not software practice.
26. Li, P., Ko, A., Zhu, J. (2015). [What Makes a Great Software Engineer?](https://faculty.washington.edu/ajko/papers/Li2015GreatEngineers.pdf) ICSE 2015. Interviews with 59 Microsoft engineers across 13 divisions; how expertise forms.
27. Baltes, S., Diehl, S. (2018). [Towards a Theory of Software Development Expertise](https://arxiv.org/pdf/1807.06087). ESEC/FSE 2018. Survey of 335 developers; expertise through repetition; mentoring point is the authors' recommendation.
28. Rousseau, D. M., Stouten, J. (2025). [Experts and Expertise in Organizations: An Integrative Review on Individual Expertise](https://doi.org/10.1146/annurev-orgpsych-020323-012717). *Annual Review of Organizational Psychology and Organizational Behavior*. Integrative review; years of experience alone an unreliable proxy; sets no fixed time to expertise.
29. Cook, D. A., Hatala, R., Brydges, R., et al. (2011). [Technology-enhanced simulation for health professions education: a systematic review and meta-analysis](https://pubmed.ncbi.nlm.nih.gov/21900138/). *JAMA* 306(9), 978–988. Meta-analysis of 609 studies (35,226 trainees), compared with no intervention; medicine, not software.
30. EASA (n.d.). [Flight Simulation Training Devices (FSTD)](https://www.easa.europa.eu/en/node/18379). European Union Aviation Safety Agency. Regulator's description of simulators in pilot training; not an outcome study.
31. Casner, S., Geven, R., Recker, M., Schooler, J. (2014). [The retention of manual flying skills in the automated cockpit](https://gwern.net/doc/technology/2014-casner.pdf). *Human Factors* 56(8), 1506–1516. Small study (16 pilots); cognitive skills degraded more than manual skills.
32. Lee, H.-P. et al. (2025). [The Impact of Generative AI on Critical Thinking](https://advait.org/files/lee_2025_ai_critical_thinking_survey.pdf). CHI 2025. Survey of 319 knowledge workers; association, not causation.
33. Simkute, A. et al. (2024). [Ironies of Generative AI](https://arxiv.org/abs/2402.11364). arXiv preprint. Bridges automation ironies to generative AI; not peer-reviewed.
34. Brynjolfsson, E., Chandar, B., Chen, R. (2026). [Canaries in the Coal Mine?](https://digitaleconomy.stanford.edu/publication/canaries-in-the-coal-mine/) Stanford Digital Economy Lab, revised 12 August 2026. Descriptive; gap measured against less-exposed peers; occupations broadly, not software engineers specifically.
35. Westby, Modestino & Cheng (2026). [Generative AI and the Redefinition of Entry-Level Software Work](https://www.iza.org/en/publications/dp/18723). IZA Discussion Paper 18723, June 2026. US online vacancies; about 14–15% relative decline in junior versus senior software developer postings; experience requirements rose within titles; vacancies are not hires, wages or a definitive causal estimate.
36. SignalFire (2026). [State of Talent 2026](https://www.signalfire.com/blog/signalfire-state-of-talent-report-2026). SignalFire. Industry report on new-graduate and senior hiring shares.
37. Shen, J., Tamkin, A. (2026). [AI assistance and coding skills](https://www.anthropic.com/research/AI-assistance-coding-skills). Anthropic; [arXiv preprint](https://arxiv.org/abs/2601.20245). Quiz 50% (AI) vs 67% (control), 17 percentage points; task-time difference not statistically significant. RCT with 52 mostly junior engineers; skill formation, not experienced engineers; the conceptual-use pattern is a small qualitative subgroup observation.
38. Brosch, Langer, Lergetporer, Mueller, Pfeifer, Tschoepe (2026). [Task Expansion with Generative AI: Experimental Evidence on Middle-Skilled Early-Career Workers](https://www.iza.org/en/publications/dp/18999/task-expansion-with-generative-ai-experimental-evidence-on-middle-skilled-early-career-workers). IZA Discussion Paper 18999. Experiment with 673 IT apprentices at twelve German vocational schools. Counter-evidence: AI widens novices' task range.
39. LeadDev (2025). [The AI Impact Report 2025](https://leaddev.com/wp-content/uploads/2025/08/THE-AI-IMPACT-REPORT-2025-download__LDMO__.pdf). LeadDev, August 2025; fieldwork 30 May–21 June 2025, n = 883. Perception survey of engineering leaders and practitioners; not measured mentoring hours.
40. Yu, S., Moon, T. (2026). [Who Will Become the Next Senior? How Generative AI Erodes the Development Pathway in Software Engineering](https://ojs.aaai.org/index.php/AIES/article/view/43353). Proceedings of the Ninth AAAI/ACM Conference on AI, Ethics, and Society (AIES 2026); earlier version as [arXiv:2607.17067](https://arxiv.org/abs/2607.17067). Peer-reviewed conference paper; 14 qualitative interviews in South Korea; supporting, not measuring.
41. Levels.fyi (2025). [End of Year Pay Report 2025](https://levels.fyi/2025/report.md). Levels.fyi. Self-reported US compensation by level.
42. Dice (2025). [Tech Salary Report](https://dice.com/recruiting/ebooks/dice-tech-salary-report). Dice. Survey of US tech pay in 2024; premium for those building AI solutions vs peers not doing AI work, a group that skews senior.
43. PwC (2026). [2026 Global AI Jobs Barometer](https://www.pwc.com/gx/en/news-room/press-releases/2026/pwc-2026-ai-jobs-barometer.html). Press release, 15 June 2026. Job ads in 27 countries and territories; cross-occupation posted-wage premium for AI skills (62%) and growth-rate comparison of "professionalised" vs "democratised" jobs (42% faster since 2021); not engineering-specific, offered not realised pay.
44. Fuchs, Gersbach & Schmassmann (2025; revised 13 October 2026). [The Complexity Premium](https://cepr.org/publications/dp20290). CEPR Discussion Paper DP20290. Centre for Economic Policy Research. Task-based model calibrated on US occupational data (2004–2025); also predicts AI may reduce complexity premia for most workers; not a direct measurement of engineering pay.

**Evidence note.** The thesis is the author's conditional forecast and systems synthesis, not a measured trend. Experiments, field trials, observational studies, industry reports, analyst forecasts, regulatory texts and executive statements have different evidential roles. Transferring Bainbridge's findings from process operators to software architects is a reasoned hypothesis; no direct study of skill decay in experienced software engineers was found, and no large primary study measuring a decline in mentoring was found. The workload studies are short controlled experiments, not evidence on continuous multi-agent operations. Labour-market data, including vacancy data, do not isolate AI's effect from interest rates, post-2021 correction and the wider slowdown. Executive statements illustrate the narrative and are not evidence of outcomes. Figures marked as conceptual explain mechanisms; they are not statistical charts.

## About the author

**Vitalii Oborskyi** leads delivery and PMO work and researches how AI changes software engineering, operating models and responsibility. He is the author of Uncertainty Architecture and The Subprime Code Crisis.

[Website and research](https://vitaliioborskyi.ai/) · [LinkedIn](https://www.linkedin.com/in/vitaliioborskyi/)

© 2026 Vitalii Oborskyi. Original text and diagrams: CC BY 4.0. Third-party sources retain their rights.
