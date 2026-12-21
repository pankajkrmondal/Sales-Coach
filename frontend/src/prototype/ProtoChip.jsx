import { useNavigate } from 'react-router-dom';
import { App as AntApp } from 'antd';
import { useProto } from './store.jsx';
import { BETA_ROLES, HOME_OF, PART_LABEL, PERSONAS, PHASE1_ROLES, PRODUCT_NAME, ROLE_LABEL, STAGE_LABEL } from './data.js';
import { stagesFor } from './selectors.js';

const DEMO_STAGES = ['learning', 'sales', 'practise', 'cert', 'certified'];

/**
 * The prototype's own controls, kept out of the screens: a small floating chip at the
 * bottom right with the role switch, Asha's stage and "Start over". It is not part of the
 * app's design. "Product learning" off shows a learner who already knows the product (the
 * real switch, by team and person, comes later). The stage switch sets Asha's example progress to the start of a stage, so
 * each stage can be shown without working through the course first (it is logged).
 */
export default function ProtoChip() {
  const { state, act } = useProto();
  const navigate = useNavigate();
  const { modal } = AntApp.useApp();
  const { learnOff } = state.learner;

  const switchRole = (next) => {
    if (next === 'choose') {
      navigate('/prototype');
      return;
    }
    act('SET_ROLE', { role: next });
    navigate(HOME_OF[next]);
  };

  const startOver = () =>
    modal.confirm({
      title: 'Start over?',
      content: 'All example data goes back to how it started, including the Activity log.',
      okText: 'Start over',
      cancelText: 'Cancel',
      onOk: () => {
        act('RESET');
        navigate('/prototype');
      },
    });

  return (
    <div className="tq-chip-float" role="region" aria-label="Prototype controls" title={`${PRODUCT_NAME} prototype · example data in this browser only`}>
      <span style={{ fontWeight: 600 }}>Prototype</span>
      <span className="sep" aria-hidden="true" />
      <label htmlFor="proto-role" className="tq-muted">
        Signed in as
      </label>
      <select id="proto-role" className="tq-select" value={state.role ?? ''} onChange={(e) => switchRole(e.target.value)}>
        {PHASE1_ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]} · {PERSONAS[r].name.split(' ')[0]}
          </option>
        ))}
        {BETA_ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]} (Beta)
          </option>
        ))}
        <option value="choose">Choose a role…</option>
      </select>
      <span className="sep" aria-hidden="true" />
      <label htmlFor="proto-stage" className="tq-muted">
        {PERSONAS.learner.name.split(' ')[0]}&apos;s stage
      </label>
      <select id="proto-stage" className="tq-select" value={stagesFor(state).current} onChange={(e) => act('DEMO_STAGE', { stage: e.target.value })}>
        {DEMO_STAGES.filter((st) => !(learnOff && st === 'learning')).map((st) => (
          <option key={st} value={st}>
            {/* G-07: two starting points in Learning, named by their part */}
            {PART_LABEL[st] ? `Learning: ${PART_LABEL[st]}` : STAGE_LABEL[st]}
          </option>
        ))}
      </select>
      <label className="tq-chip-check">
        <input type="checkbox" checked={!learnOff} onChange={(e) => act('DEMO_LEARN', { off: !e.target.checked })} />
        Product learning
      </label>
      <button type="button" className="tq-btn outline chip" onClick={startOver}>
        Start over
      </button>
    </div>
  );
}
