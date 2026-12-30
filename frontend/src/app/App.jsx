
import React from "react";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

// Authentication
import Login from "../pages/auth/Login";
import RoleRedirect from "../routes/RoleRedirect";
import ProtectedRoute from "../routes/ProtectedRoute";
import ForgotPassword from "../pages/auth/ForgotPassword";
import VerifyResetCode from "../pages/auth/VerifyResetCode";
import ResetPassword from "../pages/auth/ResetPassword";
import Profile from "../pages/profile/profile"
import Notifications from "../pages/notifications/notifications";
import ScrollToTop from "../components/ScrollToTop/ScrollToTop";
// Layouts
import AdminLayout from "../layouts/AdminLayout/AdminLayout";
import EmployeeLayout from "../layouts/EmployeeLayout/EmployeeLayout";
import ManagerLayout from "../layouts/ManagerLayout/ManagerLayout";
import ResponsableAchatLayout from "../layouts/ResponsableAchatLayout/ResponsableAchatLayout";

// Admin pages
import Dashboard from "../pages/admin/Dashboard/Dashboard";
import Users from "../pages/admin/Users/Users";
import Departments from "../pages/admin/Departments/Departments";
import Ressources from "../pages/admin/ResourceCategories/AdminResourceCategories";
import AdminSuppliers from "../pages/admin/Suppliers/AdminSuppliers";
import AdminSettings from "../pages/admin/Settings/AdminSettings";

// Employee pages
import EmployeeDashboard from "../pages/employee/Dashboard/Dashboard";
import CreateRequest from "../pages/employee/CreateRequest/CreateRequest";
import MyRequests from "../pages/employee/MyRequests/MyRequests";
import RequestDetails from "../pages/employee/RequestDetails/RequestDetails";
import MyTracking from "../pages/employee/MyTracking/MyTracking";

// Manager pages
import ManagerDashboard from "../pages/manager/Dashboard/Dashboard";
import ManagerRequests from "../pages/manager/Requests/ManagerRequests";
import Quotes from "../pages/manager/Quotes/Quotes";
import QuoteDetails from "../pages/manager/QuoteDetails/QuoteDetails";
import PurchaseOrderTracking from "../pages/manager/PurchaseOrderTracking/PurchaseOrderTracking";
import ManagerRequestDetails from "../pages/manager/RequestDetails/RequestDetails"

// Responsable Achat Pages
import ResponsableAchatDashboard from "../pages/responsableAchat/Dashboard/Dashboard"
import Requests from "../pages/responsableAchat/Requests/Requests";
import RequestsDetails from "../pages/responsableAchat/Requests/RequestDetails"
import Consultation from "../pages/responsableAchat/Consultations/Consultations";
import ConsultationDetails from "../pages/responsableAchat/Consultations/ConsultationDetails";
import Quote from "../pages/responsableAchat/Quotes/Quotes";
import QuotesDetails from "../pages/responsableAchat/Quotes/QuoteDetails"
import SelectedArticles from "../pages/responsableAchat/SelectedArticles/SelectedArticles";
import PurchaseOrderReceipts from "../pages/responsableAchat/PurchaseOrderReceipts/PurchaseOrderReceipts";

const Unauthorized = () => (
    <div>
        <h1>Accès refusé</h1>
        <p>Vous n'avez pas l'autorisation d'accéder à cette page.</p>
    </div>
);



function App() {
    return (
        <BrowserRouter>
          <ScrollToTop />
            <Routes>
                {/* Public routes */}
                <Route path="/" element={<RoleRedirect />} />
                <Route path="/login" element={<Login />} />
                <Route path="/unauthorized" element={<Unauthorized />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/verify-reset-code" element={<VerifyResetCode />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Employee workspace */}
                <Route
                    path="/employee"
                    element={
                        <ProtectedRoute allowedRoles={["EMPLOYEE"]}>
                            <EmployeeLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={<Navigate to="dashboard" replace />}
                    />

                    <Route
                        path="dashboard"
                        element={<EmployeeDashboard />}
                    />

                    <Route
                        path="requests/new"
                        element={<CreateRequest />}
                    />

                    <Route
                        path="requests"
                        element={<MyRequests />}
                    />

                    <Route
                        path="requests/:id"
                        element={<RequestDetails />}
                    />

                    <Route
                        path="tracking"
                        element={<MyTracking />}
                    />
                    <Route
                        path="profile"
                        element={<Profile />}
                    />

                    <Route
                        path="notifications"
                        element={<Notifications />}
                    />

                </Route>

                {/* Manager workspace */}

                    <Route
                        path="/manager"
                        element={
                            <ProtectedRoute allowedRoles={["MANAGER"]}>
                                <ManagerLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route
                            index
                            element={<Navigate to="dashboard" replace />}
                        />

                        <Route
                            path="dashboard"
                            element={<ManagerDashboard />}
                        />

                        <Route
                            path="requests"
                            element={<ManagerRequests />}
                        />

                        <Route
                            path="requests/:id"
                            element={<ManagerRequestDetails />}
                        />

                        <Route
                            path="quotes"
                            element={<Quotes />}
                        />

                        <Route
                            path="quotes/:quoteId"
                            element={<QuoteDetails />}
                        />

                        <Route
                            path="purchase-order-tracking"
                            element={<PurchaseOrderTracking />}
                        />

                        <Route
                            path="profile"
                            element={<Profile />}
                        />

                        <Route
                            path="notifications"
                            element={<Notifications />}
                        />
                    </Route>

                {/* Responsable Achat workspace */}
                <Route
                    path="/purchase"
                    element={
                        <ProtectedRoute allowedRoles={["RESPONSABLE_ACHAT"]}>
                            <ResponsableAchatLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={<Navigate to="dashboard" replace />}
                    />

                    <Route
                        path="dashboard"
                        element={<ResponsableAchatDashboard />}
                    />

                    <Route
                        path="requests"
                        element={<Requests />}
                    />

                    <Route
                        path="requests/:id"
                        element={<RequestsDetails />}
                    />

                    <Route
                        path="consultations"
                        element={<Consultation/>}
                    />
                    <Route
                        path="consultations/:id"
                        element={<ConsultationDetails/>}
                    />

                    <Route
                        path="quotes"
                        element={<Quote />}
                    />

                    <Route
                        path="quotes/:quoteId/extractions"
                        element={<QuotesDetails />}
                    />

                    <Route
                        path="comparison"
                        element={<SelectedArticles />}
                    />

                    <Route
                        path="receipts"
                        element={<PurchaseOrderReceipts />}
                    />

                    <Route
                        path="profile"
                        element={<Profile />}
                    />

                    <Route
                        path="notifications"
                        element={<Notifications />}
                    />
                </Route>

                {/* Admin workspace */}
                <Route
                    path="/admin"
                    element={
                        <ProtectedRoute allowedRoles={["ADMIN"]}>
                            <AdminLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={<Navigate to="dashboard" replace />}
                    />

                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="users" element={<Users />} />
                    <Route path="departments" element={<Departments />} />
                    <Route path="resources" element={<Ressources />} />
                    <Route path="suppliers" element={<AdminSuppliers />} />
                    <Route path="settings" element={<AdminSettings />} />
                    <Route
                        path="profile"
                        element={<Profile />}
                    />

                    <Route
                        path="notifications"
                        element={<Notifications />}
                    />
                </Route>

                {/* Fallback */}
                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
