import StageLocked from '../../components/StageLocked.jsx';
import { salesPath, stageLabel } from './sales/useSales.js';

/** Practise is not open yet: what is left of Learning, and the button that goes on with it. */
export default function PractiseLocked({ programId, sales, modulesDone, modules, courseComplete }) {
  const stage = `${stageLabel(sales, 'practise')} · Practise`;
  const title = 'Practise opens when Learning is finished';
  if (courseComplete) {
    return (
      <StageLocked
        stage={stage}
        title={title}
        text={`You have finished ${sales.state?.doneCount ?? 0} of ${sales.state?.total ?? 5} Sales learning topics. Pass the rest of the topic quizzes and Practise opens by itself.`}
        cta="Continue Sales learning"
        to={salesPath(programId)}
      />
    );
  }
  return (
    <StageLocked
      stage={stage}
      title={title}
      text={`You have finished ${modulesDone} of ${modules} modules. Pass the rest of the module quizzes${sales.available ? ', then Sales learning,' : ''} and Practise opens by itself.`}
      cta="Continue Product learning"
      to={`/learn/programs/${programId}`}
    />
  );
}
