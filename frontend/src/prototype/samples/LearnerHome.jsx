import { CardHead, Hl, LinkButton, PageHead, Stat } from '../../tq/ui.jsx';
import { StageBox, StageOpens, StageProgress, Stages } from '../../tq/StageBox.jsx';

/** Sample 5: the learner's Home. A learner in stage 2, Practise. */
export default function LearnerHome() {
  return (
    <>
      <PageHead
        title={
          <>
            Good morning, <Hl>Asha</Hl>
          </>
        }
        lead="You are in stage 2 of 3: Practise. Reach 75% readiness and make 5 scored calls to open Certification."
      />

      <section className="tq-dark" aria-labelledby="next-h">
        <div className="tq-dark-text">
          <p className="tq-label-caps light">Your next step</p>
          <h2 id="next-h">Warm up with a drill: ask before you pitch</h2>
          <p className="line">A short chat with a practice buyer. Up to 6 messages, then your feedback.</p>
        </div>
        <div className="tq-dark-side">
          <LinkButton to="/prototype/samples/drill" kind="white" size="lg" arrow>
            Start the drill
          </LinkButton>
        </div>
      </section>

      <section aria-labelledby="path-h" className="smp-stack">
        <div className="tq-head-text">
          <h2 id="path-h" className="tq-sec">
            Your path to the certificate
          </h2>
          <p className="tq-sub">Each stage opens when the one before it is finished.</p>
        </div>
        <Stages
          boxes={[
            <StageBox key="learn" status="done" n="Stage 1" title="Learning" what="Know the product, then learn how to sell." foot={{ k: 'Finished', v: '19 Dec 2026' }}>
              <StageProgress left="Product learning" right="5 of 5 modules" percent={100} tone="green" label="Product learning: 5 of 5 modules" />
              <StageProgress left="Sales learning" right="5 of 5 topics" percent={100} tone="green" label="Sales learning: 5 of 5 topics" />
            </StageBox>,
            <StageBox
              key="practise"
              status="here"
              icon="practise"
              tone="practise"
              n="Stage 2"
              title="Practise"
              what="Warm up with short drills, then role play with AI buyers."
              foot={{ k: 'Finishes when', v: 'Your readiness reaches 75% and you have made 5 scored calls.' }}
            >
              <StageProgress left="62% readiness" right="target 75%" percent={(62 / 75) * 100} tone="blue" label="Readiness 62%, target 75%" />
              <StageProgress left="Scored calls" right="3 of 5" percent={60} tone="blue" label="3 of 5 scored calls" />
            </StageBox>,
            <StageBox
              key="cert"
              status="locked"
              icon="award"
              n="Stage 3"
              title="Certification"
              what="Pass a scored call with a certification buyer."
              foot={{ k: 'Finishes when', v: 'You pass 1 certification call.' }}
            >
              <StageOpens>Opens at 75% readiness and 5 scored calls. You need 13 more points and 2 more calls.</StageOpens>
            </StageBox>,
          ]}
        />
      </section>

      <section className="tq-card" aria-labelledby="week-h">
        <CardHead icon="clock" id="week-h" title="This week" />
        <div className="tq-stats">
          <Stat kicker="Scored calls" value="2" note="3 in total" />
          <Stat kicker="Readiness" value="62%" note="Up 8 points" />
          <Stat kicker="Drills" value="1 of 5" note="4 left to try" />
        </div>
      </section>
    </>
  );
}
