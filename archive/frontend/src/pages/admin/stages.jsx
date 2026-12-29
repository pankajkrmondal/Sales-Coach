/** The learner stages shown in the Admin Panel (home, People): colour, label and meaning. */
import { Tag } from 'antd';

export const STAGE_META = {
  not_started: { label: 'Not started', color: 'default', bar: '#b4b0c8', text: 'Have not opened the training' },
  learning: { label: 'Learning', color: 'purple', bar: 'linear-gradient(90deg,#5a32d6,#7c5cf0)', text: 'Reading modules and taking quizzes' },
  sales: { label: 'Sales training', color: 'magenta', bar: 'linear-gradient(90deg,#c2338a,#e0589f)', text: 'Learning how to sell, topic by topic' },
  practise: { label: 'Practise', color: 'cyan', bar: 'linear-gradient(90deg,#1f7ae0,#18b5d6)', text: 'Practising with AI buyers' },
  certification: { label: 'Certification', color: 'orange', bar: 'linear-gradient(90deg,#f0a43a,#e8772e)', text: 'Ready for the certification conversation' },
  certified: { label: 'Certified', color: 'green', bar: '#22a861', text: 'Certificate issued' },
};
export const STAGES = Object.keys(STAGE_META);

export function StageTag({ stage }) {
  const m = STAGE_META[stage];
  if (!m) return null;
  return <Tag className="mw-stage-tag" color={m.color}><span className="dot" />{m.label}</Tag>;
}

