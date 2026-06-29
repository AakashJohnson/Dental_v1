import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { ADMIN_ROLES, APPLICATION_ROLES, CAN_CREATE_APPLICATION, INSPECTION_VIEW_ROLES, INSPECTION_MANAGE_ROLES, PROFORMA_ROLES, OBSERVER_ROLES, REPORT_ROLES } from './lib/roles.js';

// Route-level code splitting: each page (and the heavy libs it pulls in —
// three.js, leaflet, ogl, recharts) loads only when its route is visited.
const PublicLayout = lazy(() => import('./pages/PublicLayout.jsx'));
const Home = lazy(() => import('./pages/Home.jsx'));
const Colleges = lazy(() => import('./pages/Colleges.jsx'));
const CollegeProfile = lazy(() => import('./pages/CollegeProfile.jsx'));
const Process = lazy(() => import('./pages/Process.jsx'));
const Documents = lazy(() => import('./pages/Documents.jsx'));
const Regulations = lazy(() => import('./pages/Regulations.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Inspection = lazy(() => import('./pages/Inspection.jsx'));
const Workflows = lazy(() => import('./pages/Workflows.jsx'));
const WorkflowDetail = lazy(() => import('./pages/WorkflowDetail.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Walkthrough = lazy(() => import('./pages/Walkthrough.jsx'));
const DashboardLayout = lazy(() => import('./pages/dashboard/DashboardLayout.jsx'));
const Overview = lazy(() => import('./pages/dashboard/Overview.jsx'));
const Applications = lazy(() => import('./pages/dashboard/Applications.jsx'));
const NewApplication = lazy(() => import('./pages/dashboard/NewApplication.jsx'));
const Inspections = lazy(() => import('./pages/dashboard/Inspections.jsx'));
const Proforma = lazy(() => import('./pages/dashboard/Proforma.jsx'));
const ObserverReview = lazy(() => import('./pages/dashboard/ObserverReview.jsx'));
const InspectionReport = lazy(() => import('./pages/dashboard/InspectionReport.jsx'));
const AdminPanel = lazy(() => import('./pages/dashboard/AdminPanel.jsx'));
const ShowList = lazy(() => import('./pages/dashboard/ShowList.jsx'));
const Reports = lazy(() => import('./pages/dashboard/Reports.jsx'));

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Loading">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-clinic" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="/colleges" element={<Colleges />} />
          <Route path="/colleges/:id" element={<CollegeProfile />} />
          <Route path="/process" element={<Process />} />
          <Route path="/workflows" element={<Workflows />} />
          <Route path="/workflows/:key" element={<WorkflowDetail />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/regulations" element={<Regulations />} />
          <Route path="/inspection" element={<Inspection />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Standalone focused recorder — no public marketing chrome */}
        <Route
          path="/walkthrough"
          element={
            <ProtectedRoute>
              <Walkthrough />
            </ProtectedRoute>
          }
        />

        {/* Standalone authenticated live AI inspection ("Conduct inspection") —
            same DantaDrishti capture page, but gated behind login so field
            roles stay inside the app instead of the public marketing route. */}
        <Route
          path="/conduct"
          element={
            <ProtectedRoute>
              <Inspection />
            </ProtectedRoute>
          }
        />

        {/* Authenticated, role-aware dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Overview />} />
          <Route
            path="applications/new"
            element={
              <ProtectedRoute roles={CAN_CREATE_APPLICATION}>
                <NewApplication />
              </ProtectedRoute>
            }
          />
          <Route
            path="applications/:applicationId"
            element={
              <ProtectedRoute roles={APPLICATION_ROLES}>
                <Applications />
              </ProtectedRoute>
            }
          />
          <Route
            path="applications"
            element={
              <ProtectedRoute roles={APPLICATION_ROLES}>
                <Applications />
              </ProtectedRoute>
            }
          />
          <Route
            path="proforma"
            element={
              <ProtectedRoute roles={PROFORMA_ROLES}>
                <Proforma />
              </ProtectedRoute>
            }
          />
          <Route
            path="proforma/:applicationId"
            element={
              <ProtectedRoute roles={PROFORMA_ROLES}>
                <Proforma />
              </ProtectedRoute>
            }
          />
          <Route
            path="inspections"
            element={
              <ProtectedRoute roles={INSPECTION_MANAGE_ROLES}>
                <Inspections />
              </ProtectedRoute>
            }
          />
          <Route
            path="showlist"
            element={
              <ProtectedRoute roles={INSPECTION_MANAGE_ROLES}>
                <ShowList />
              </ProtectedRoute>
            }
          />
          <Route
            path="showlist/:applicationId"
            element={
              <ProtectedRoute roles={INSPECTION_MANAGE_ROLES}>
                <ShowList />
              </ProtectedRoute>
            }
          />
          <Route
            path="observer"
            element={
              <ProtectedRoute roles={OBSERVER_ROLES}>
                <ObserverReview />
              </ProtectedRoute>
            }
          />
          <Route
            path="report/:sessionId"
            element={
              <ProtectedRoute roles={INSPECTION_VIEW_ROLES}>
                <InspectionReport />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports"
            element={
              <ProtectedRoute roles={REPORT_ROLES}>
                <Reports />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute roles={ADMIN_ROLES}>
                <AdminPanel />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
