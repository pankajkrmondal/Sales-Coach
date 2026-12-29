import { useNavigate } from 'react-router-dom';
import FullPageMessage from '../components/FullPageMessage.jsx';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <FullPageMessage failed={false} title="Page not found" text="There is no page at this address." action="Go home" onAction={() => navigate('/')} />
  );
}
