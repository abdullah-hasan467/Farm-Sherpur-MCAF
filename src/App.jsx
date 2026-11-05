import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Public from "./Public";
import { Theme } from "./ctx";
const Admin = lazy(() => import("./Admin"));
export default function App() {
  return (
    <>
      <Theme />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/*" element={<Public />} />
        </Routes>
      </Suspense>
    </>
  );
}
