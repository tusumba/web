import { Notifications, Invitations } from './account/Social';
import { Complaints } from './account/Complaints';
import { NewClub } from './account/Club';
import './account/workspace.css';
import { useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { FriendsPage } from './friends/FriendsPage';
import { AccountPage } from './pages/AccountPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ModerationLayout } from './moderation/ModerationLayout';
import { ModeratorRoute } from './moderation/ModeratorRoute';
import { ModerationQueuePage } from './moderation/ModerationQueuePage';
import { ModerationDetailPage } from './moderation/ModerationDetailPage';
import './moderation/moderation.css';
import { ComplaintsQueuePage } from './moderation/complaints/ComplaintsQueuePage';
import { ComplaintDetailPage } from './moderation/complaints/ComplaintDetailPage';
import './moderation/complaints/complaints.css';
import { LogPage } from './moderation/log/LogPage';
import { LogDetailPage } from './moderation/log/LogDetailPage';
import './moderation/log/log.css';
import { ClubsLayout } from './clubs/ClubsLayout';
import { ClubsPage } from './clubs/ClubsPage';
import { ClubDetailPage } from './clubs/ClubDetailPage';
import './clubs/clubs.css';
import { EventCatalogPage } from './events/EventCatalogPage';
import { EventDetailPage } from './events/EventDetailPage';
import './events/events.css';
import { MyTicketsPage } from './tickets/MyTicketsPage';
import { attempts } from './tickets/attempts';
import { isClubId as isUuid } from './clubs/model';
import { PurchasePage } from './tickets/PurchasePage';
import { NewEventPage } from './applications/NewEventPage';
import { MyApplicationsPage } from './applications/MyApplicationsPage';
import './styles/participation.css';
import { MyRegistrationsPage } from './registrations/MyRegistrationsPage';
import './registrations/registrations.css';

function PageNavigation() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Поддерживаем возврат с purchase_id в query и возврат в корень в той же вкладке.
function Entry({ fallback }: { fallback: string }) {
  const { search, pathname } = useLocation();
  const id = new URLSearchParams(search).get('purchase_id') ??
    (pathname === '/' ? attempts().find(item => item.purchaseId)?.purchaseId : undefined);
  return <Navigate to={id && isUuid(id) ? '/purchases/' + id : fallback} replace/>;
}

export function App() {
  return <AuthProvider><BrowserRouter><PageNavigation /><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/events" element={<ClubsLayout />}>
      <Route index element={<EventCatalogPage />} />
      <Route path=":id" element={<EventDetailPage />} />
    </Route>
    <Route path="/clubs" element={<ClubsLayout />}>
      <Route index element={<ClubsPage />} />
      <Route path=":id" element={<ClubDetailPage />} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route element={<ClubsLayout />}>
        <Route path="/events/new" element={<NewEventPage />} />
        <Route path="/purchases/:id" element={<PurchasePage />} />
        <Route path="/orders/:id" element={<PurchasePage />} />
        <Route path="/payment/return" element={<PurchasePage />} />
      </Route>
      <Route path="/account" element={<ClubsLayout />}>
        <Route index element={<AccountPage />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="invitations" element={<Invitations />} />
        <Route path="complaints/:id?" element={<Complaints />} />
        <Route path="clubs/new" element={<NewClub />} />
        <Route path="tickets" element={<MyTicketsPage />} />
        <Route path="applications" element={<MyApplicationsPage />} />
        <Route path="friends" element={<FriendsPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
      </Route>
      <Route element={<ModeratorRoute />}>
        <Route path="/moderation" element={<ModerationLayout />}>
          <Route index element={<Navigate to="applications" replace />} />
          <Route path="applications" element={<ModerationQueuePage />} />
          <Route path="applications/:id" element={<ModerationDetailPage />} />
          <Route path="complaints" element={<ComplaintsQueuePage />} />
          <Route path="complaints/:id" element={<ComplaintDetailPage />} />
          <Route path="log" element={<LogPage />} />
          <Route path="log/:id" element={<LogDetailPage />} />
        </Route>
      </Route>
      <Route path="/app" element={<Outlet />}>
        <Route index element={<Navigate to="/account" replace />} />
      </Route>
    </Route>
    <Route path="/" element={<Entry fallback="/events" />} />
    <Route path="*" element={<Entry fallback="/account" />} />
  </Routes></BrowserRouter></AuthProvider>;
}
