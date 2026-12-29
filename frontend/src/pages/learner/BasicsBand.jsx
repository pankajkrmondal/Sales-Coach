import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { errorMessage } from '../../services/api.js';
import Icon from '../../tq/icons.jsx';
import { Band, Button, Failed, IconTile, LinkButton, Pill } from '../../tq/ui.jsx';
import { drillPath, useDrills } from './useDrills.js';

/**
 * Practise the basics on Practise (G-07, approved picture 06): one short drill for each Sales learning topic, in
 * any order. A warm-up: drills never change readiness. A course without these topics has no list.
 */
export default function BasicsBand({ programId }) {
  const { data, error, refetch, isFetching, left, limitText } = useDrills(programId);
  const ref = useRef(null);
  const { hash } = useLocation();
  const topics = data?.topics ?? [];
  const shown = topics.length > 0;
  useEffect(() => {
    if (shown && hash === '#basics') ref.current?.scrollIntoView({ block: 'start' });
  }, [shown, hash]);

  if (!shown && !(error && !data)) return null;
  const next = topics.find((t) => !t.result)?.id; // the one main button: the first drill not done yet
  return (
    <div className="tq tq-themed tq-in-app tq-basics-wrap">
      <section ref={ref} id="basics" className="tq-card" aria-labelledby="basics-h">
        <div className="tq-basics-head">
          <IconTile icon="practise" tone="practise" />
          <div className="tq-basics-text">
            <div className="tq-chips">
              <h2 id="basics-h" className="tq-h2">Practise the basics</h2>
              <Pill tone="new">Warm-up</Pill>
            </div>
            <p className="tq-p">
              A short chat with an AI customer for each Sales learning topic, then feedback on the steps you used. Warm-ups do not count towards your readiness.
            </p>
          </div>
        </div>
        {!shown && <Failed title="The drills could not be loaded" onRetry={() => refetch()} retrying={isFetching}>{errorMessage(error)}</Failed>}
        {shown && left === 0 && <Band tone="warn"><p className="tq-p">{limitText}</p></Band>}
        {shown && (
          <ol className="tq-drills">
            {topics.map((t, i) => {
              const { result } = t;
              const name = `${i + 1}. ${t.title}: ${t.name}`;
              const label = `${result ? 'Do again' : 'Start'}: drill ${name}`;
              return (
                <li key={t.id}>
                  <span className={`mark${result ? ' done' : ''}`} aria-hidden="true">{result ? <Icon name="check" size={16} width={2.5} /> : i + 1}</span>
                  <span className="what">
                    <b>{name}</b>
                    <span>{t.who}: “{t.opener}”</span>
                  </span>
                  <span className="end">
                    {result && <span className="result">Done · {result.best} of {result.of} steps</span>}
                    {left === 0 ? (
                      <Button disabled aria-label={label}>{result ? 'Again' : 'Start'}</Button>
                    ) : (
                      <LinkButton to={drillPath(programId, t.id)} kind={t.id === next ? 'primary' : 'outline'} arrow={!result} aria-label={label}>
                        {result ? 'Again' : 'Start'}
                      </LinkButton>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {shown && left > 0 && left !== Infinity && <p className="tq-small">{left} of {data.usage.limit} drills left today</p>}
      </section>
    </div>
  );
}
