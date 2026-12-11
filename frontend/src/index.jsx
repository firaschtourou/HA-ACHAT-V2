import React from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";
import { AuthProvider } from "./context/AuthContext";

import "./styles/global.css";
import { ToastProvider } from "./context/ToastContext";

const root = createRoot(document.getElementById("root"));

root.render(
    <React.StrictMode>
         <ToastProvider>
            <AuthProvider>
                <App />
            </AuthProvider>
        </ToastProvider>
    </React.StrictMode>
);
