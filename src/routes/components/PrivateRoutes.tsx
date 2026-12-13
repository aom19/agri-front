import { lazy, Suspense } from 'react'
import { Navigate, Route } from 'react-router-dom'
import { DashboardPage } from '../../pages/dashboard'
import { ProfilePage } from '../../pages/profile/ProfilePage'
import SettingsPage from '../../pages/settings/SettingsPage'
import { CHANGE_PASSWORD_PATH, ProtectedRoute } from '../../components/RouteGuards'
import ChangePasswordPage from '../../pages/auth/ChangePasswordPage'
import { RequirePermission } from '../../components/RequirePermission'
import DashboardLayout from '../../layouts/DashboardLayout'
import ForbiddenPage from '../../pages/ForbiddenPage'
import PageLoader from './PageLoader'

const MachinesPage = lazy(() => import('../../pages/machines/MachinesPage'))
const ResourcesPage = lazy(() => import('../../pages/resources/ResourcesPage'))
const ResourceDetailPage = lazy(() => import('../../pages/resources/ResourceDetailPage'))
const PurchasesSalesPage = lazy(() => import('../../pages/purchases/PurchasesSalesPage'))
const ImplementsPage = lazy(() => import('../../pages/implements/ImplementsPage'))
const FieldsPage = lazy(() => import('../../pages/fields/FieldsPage'))
const FieldDetailPage = lazy(() => import('../../pages/fields/FieldDetailPage'))
const FieldEditorPage = lazy(() => import('../../pages/fields/editor/FieldEditorPage'))
const WeatherMapPage = lazy(() => import('../../pages/weather/WeatherMapPage'))
const MapPage = lazy(() => import('../../pages/map/MapPage'))
const OperatorsPage = lazy(() => import('../../pages/operators/OperatorsPage'))
const AssignmentsPage = lazy(() => import('../../pages/assignments/AssignmentsPage'))
const OperationTemplatesPage = lazy(() => import('../../pages/operations/OperationTemplatesPage'))
const OperationPackagesPage = lazy(
  () => import('../../pages/operation-packages/OperationPackagesPage')
)
const FieldOperationsPage = lazy(() => import('../../pages/field-operations/FieldOperationsPage'))
const PlanningCalendarPage = lazy(() => import('../../pages/planning/PlanningCalendarPage'))
const FieldOperationDetailPage = lazy(
  () => import('../../pages/field-operations/FieldOperationDetailPage')
)
const FieldOperationFormPage = lazy(
  () => import('../../pages/field-operations/FieldOperationFormPage')
)
const UsersPage = lazy(() => import('../../pages/admin/users/UsersPage'))
const RolesPage = lazy(() => import('../../pages/admin/roles/RolesPage'))
const PermissionsPage = lazy(() => import('../../pages/admin/permissions/PermissionsPage'))
const NotificationsPage = lazy(() => import('../../pages/notifications/NotificationsPage'))
const AuditLogPage = lazy(() => import('../../pages/admin/audit/AuditLogPage'))
const FarmSettingsPage = lazy(() => import('../../pages/farm-settings/FarmSettingsPage'))
const RefuelsPage = lazy(() => import('../../pages/refuels/RefuelsPage'))
const ReportsPage = lazy(() => import('../../pages/reports/ReportsPage'))
const MyReportsPage = lazy(() => import('../../pages/my-reports/MyReportsPage'))
const FieldCropsPage = lazy(() => import('../../pages/crops/FieldCropsPage'))
const SeasonsPage = lazy(() => import('../../pages/crops/SeasonsPage'))
const CropCatalogPage = lazy(() => import('../../pages/crops/CropCatalogPage'))

// ─── Private Routes ─────────────────────────────────────────────────────────────
const PrivateRoutes = () => {
  return (
    <Route element={<ProtectedRoute />}>
      {/* parolă provizorie: fără meniu, doar formularul de schimbare */}
      <Route path={CHANGE_PASSWORD_PATH} element={<ChangePasswordPage />} />
      <Route element={<DashboardLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/403" element={<ForbiddenPage />} />

        <Route
          path="/crops"
          element={
            <RequirePermission permission="crops:read">
              <Suspense fallback={<PageLoader />}>
                <FieldCropsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/seasons"
          element={
            <RequirePermission permission="crops:read">
              <Suspense fallback={<PageLoader />}>
                <SeasonsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/crop-catalog"
          element={
            <RequirePermission permission="crops:read">
              <Suspense fallback={<PageLoader />}>
                <CropCatalogPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/reports"
          element={
            <RequirePermission permission="reports:read">
              <Suspense fallback={<PageLoader />}>
                <ReportsPage />
              </Suspense>
            </RequirePermission>
          }
        />

        <Route
          path="/my-reports"
          element={
            <RequirePermission permission="field_operations:read">
              <Suspense fallback={<PageLoader />}>
                <MyReportsPage />
              </Suspense>
            </RequirePermission>
          }
        />

        <Route
          path="/map"
          element={
            <RequirePermission permission="map:read">
              <Suspense fallback={<PageLoader />}>
                <MapPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/weather-map"
          element={
            <RequirePermission permission="fields:read">
              <Suspense fallback={<PageLoader />}>
                <WeatherMapPage />
              </Suspense>
            </RequirePermission>
          }
        />

        <Route
          path="/machines"
          element={
            <RequirePermission permission="machines:read">
              <Suspense fallback={<PageLoader />}>
                <MachinesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/resources"
          element={
            <RequirePermission permission="resources:read">
              <Suspense fallback={<PageLoader />}>
                <ResourcesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/resources/:id"
          element={
            <RequirePermission permission="resources:read">
              <Suspense fallback={<PageLoader />}>
                <ResourceDetailPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/purchases-sales"
          element={
            <RequirePermission permission="resources:read">
              <Suspense fallback={<PageLoader />}>
                <PurchasesSalesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        {/* Stocurile sunt pe pagina resurselor (T12); vechiul link duce acolo. */}
        <Route path="/stocks" element={<Navigate to="/resources" replace />} />
        {/* Categoriile de resurse sunt o listă fixă (T49); vechiul link duce la resurse. */}
        <Route path="/admin/resource-types" element={<Navigate to="/resources" replace />} />
        <Route
          path="/implements"
          element={
            <RequirePermission permission="implements:read">
              <Suspense fallback={<PageLoader />}>
                <ImplementsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/fields"
          element={
            <RequirePermission permission="fields:read">
              <Suspense fallback={<PageLoader />}>
                <FieldsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/fields/new"
          element={
            <RequirePermission permission="fields:write">
              <Suspense fallback={<PageLoader />}>
                <FieldEditorPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/fields/:id/edit"
          element={
            <RequirePermission permission="fields:write">
              <Suspense fallback={<PageLoader />}>
                <FieldEditorPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/fields/:id"
          element={
            <RequirePermission permission="fields:read">
              <Suspense fallback={<PageLoader />}>
                <FieldDetailPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/operators"
          element={
            <RequirePermission permission="operators:read">
              <Suspense fallback={<PageLoader />}>
                <OperatorsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/assignments"
          element={
            <RequirePermission permission="field_operations:read">
              <Suspense fallback={<PageLoader />}>
                <AssignmentsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/operation-templates"
          element={
            <RequirePermission permission="operations:read">
              <Suspense fallback={<PageLoader />}>
                <OperationTemplatesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/operation-packages"
          element={
            <RequirePermission permission="operations:read">
              <Suspense fallback={<PageLoader />}>
                <OperationPackagesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/field-operations"
          element={
            <RequirePermission permission="field_operations:read">
              <Suspense fallback={<PageLoader />}>
                <FieldOperationsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/planning"
          element={
            <RequirePermission permission="field_operations:write">
              <Suspense fallback={<PageLoader />}>
                <PlanningCalendarPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/field-operations/new"
          element={
            <RequirePermission permission="field_operations:write">
              <Suspense fallback={<PageLoader />}>
                <FieldOperationFormPage mode="create" />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/field-operations/:id/edit"
          element={
            <RequirePermission permission="field_operations:write">
              <Suspense fallback={<PageLoader />}>
                <FieldOperationFormPage mode="edit" />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/field-operations/:id"
          element={
            <RequirePermission permission="field_operations:read">
              <Suspense fallback={<PageLoader />}>
                <FieldOperationDetailPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequirePermission permission="users:read">
              <Suspense fallback={<PageLoader />}>
                <UsersPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/admin/roles"
          element={
            <RequirePermission permission="roles:read">
              <Suspense fallback={<PageLoader />}>
                <RolesPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/admin/permissions"
          element={
            <RequirePermission permission="roles:read">
              <Suspense fallback={<PageLoader />}>
                <PermissionsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/notifications"
          element={
            <RequirePermission permission="notifications:read">
              <Suspense fallback={<PageLoader />}>
                <NotificationsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/refuels"
          element={
            <RequirePermission permission="machines:read" allData>
              <Suspense fallback={<PageLoader />}>
                <RefuelsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/farm-settings"
          element={
            <RequirePermission permission="settings:write">
              <Suspense fallback={<PageLoader />}>
                <FarmSettingsPage />
              </Suspense>
            </RequirePermission>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <RequirePermission permission="audit:read">
              <Suspense fallback={<PageLoader />}>
                <AuditLogPage />
              </Suspense>
            </RequirePermission>
          }
        />
      </Route>
    </Route>
  )
}

export default PrivateRoutes
