import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import NurseDashboard from './pages/NurseDashboard';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import NurseSignup from './pages/NurseSignup';
import PatientSignup from './pages/PatientSignup';
import DoctorSignup from './pages/DoctorSignup';
import SuperAdminSignup from './pages/SuperAdminSignup';

import VendorDashboard from './pages/VendorDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import LabDashboard from './pages/LabDashboard';
import PharmacistDashboard from './pages/PharmacistDashboard';
import FrontDeskDashboard from './pages/FrontDeskDashboard';
import ManagerSignup from './pages/ManagerSignup';
import LabTechSignup from './pages/LabTechSignup';
import PharmacistSignup from './pages/PharmacistSignup';
import FrontDeskSignup from './pages/FrontDeskSignup';
import { resolveAuthRoles, canActAsClinicalDoctor, getClinicalWorkspace } from './utils/api';

const expandAllowedRoles = (allowedRoles) => {
    const base = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    const expanded = new Set(base);
    base.forEach((r) => resolveAuthRoles(r).forEach((a) => expanded.add(a)));
    return [...expanded];
};

// Protected Route Component — checks role-specific token first, then generic
const PrivateRoute = ({ children, allowedRoles }) => {
    const roles = expandAllowedRoles(allowedRoles);

    for (const role of roles) {
        const roleToken = sessionStorage.getItem(`${role}_token`);
        const roleUser = sessionStorage.getItem(`${role}_user`);
        if (roleToken && roleUser) {
            const user = JSON.parse(roleUser);
            if (roles.includes(user.role)) return children;
        }
    }

    const token = sessionStorage.getItem('token');
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');

    if (!token) return <Navigate to="/login" />;

    const roleList = Array.isArray(allowedRoles) ? allowedRoles : (allowedRoles ? [allowedRoles] : []);
    if (roleList.includes('doctor') && canActAsClinicalDoctor(user) && getClinicalWorkspace() === 'doctor') {
        return children;
    }

    if (allowedRoles && !roles.includes(user.role)) return <Navigate to="/login" />;

    return children;
};

const App = () => {
    return (
        <Router>
            <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/nurse-signup" element={<NurseSignup />} />
                <Route path="/patient-signup" element={<PatientSignup />} />
                <Route path="/doctor-signup" element={<DoctorSignup />} />
                <Route path="/admin-signup" element={<SuperAdminSignup />} />
                <Route path="/vendor-signup" element={<Navigate to="/login" replace />} />
                <Route path="/manager-signup" element={<ManagerSignup />} />
                <Route path="/hospital_manager_signup" element={<ManagerSignup />} />
                <Route path="/hospital_manager-signup" element={<ManagerSignup />} />
                <Route path="/labtech-signup" element={<LabTechSignup />} />
                <Route path="/lab_technician_signup" element={<LabTechSignup />} />
                <Route path="/lab_technician-signup" element={<LabTechSignup />} />
                <Route path="/pharmacist-signup" element={<PharmacistSignup />} />
                <Route path="/frontdesk-signup" element={<FrontDeskSignup />} />
                <Route path="/front_desk_signup" element={<FrontDeskSignup />} />
                <Route path="/front_desk-signup" element={<FrontDeskSignup />} />

                {/* Super Admin Dashboard */}
                <Route path="/admin-dashboard" element={
                    <PrivateRoute allowedRoles={['super_admin', 'system_admin']}>
                        <SuperAdminDashboard />
                    </PrivateRoute>
                } />

                {/* Doctor Dashboard */}
                <Route path="/doctor-dashboard" element={
                    <PrivateRoute allowedRoles={['doctor', 'system_admin', 'super_admin']}>
                        <DoctorDashboard />
                    </PrivateRoute>
                } />

                {/* Nurse Dashboard — shared by individual nurse and head nurse */}
                <Route path="/nurse-dashboard" element={
                    <PrivateRoute allowedRoles={['nurse', 'head_nurse']}>
                        <NurseDashboard />
                    </PrivateRoute>
                } />

                {/* Patient Dashboard */}
                <Route path="/patient-dashboard" element={
                    <PrivateRoute allowedRoles="patient">
                        <PatientDashboard />
                    </PrivateRoute>
                } />

                {/* Vendor Portal */}
                <Route path="/vendor-login" element={<Navigate to="/login" replace />} />
                <Route path="/vendor-dashboard" element={
                    <PrivateRoute allowedRoles="vendor">
                        <VendorDashboard />
                    </PrivateRoute>
                } />

                {/* Hospital Manager Dashboard */}
                <Route path="/manager-dashboard" element={
                    <PrivateRoute allowedRoles="hospital_manager">
                        <ManagerDashboard />
                    </PrivateRoute>
                } />

                {/* Lab Dashboard — technician and incharge */}
                <Route path="/lab-dashboard" element={
                    <PrivateRoute allowedRoles={['lab_technician', 'lab_incharge']}>
                        <LabDashboard />
                    </PrivateRoute>
                } />

                {/* Pharmacist Dashboard */}
                <Route path="/pharmacist-dashboard" element={
                    <PrivateRoute allowedRoles="pharmacist">
                        <PharmacistDashboard />
                    </PrivateRoute>
                } />

                {/* Front Desk Dashboard */}
                <Route path="/frontdesk-dashboard" element={
                    <PrivateRoute allowedRoles="front_desk">
                        <FrontDeskDashboard />
                    </PrivateRoute>
                } />

                {/* Catch-all route to prevent blank screens */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Router>
    );
};

export default App;