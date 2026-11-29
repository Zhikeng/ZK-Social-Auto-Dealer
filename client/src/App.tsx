import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Feed from "./pages/Feed";
import Cars from "./pages/Cars";
import CarDetail from "./pages/CarDetail";
import Parts from "./pages/Parts";
import People from "./pages/People";
import Profile from "./pages/Profile";
import Login from "./pages/Login";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Feed />} />
        <Route path="cars" element={<Cars />} />
        <Route path="cars/:id" element={<CarDetail />} />
        <Route path="parts" element={<Parts />} />
        <Route path="people" element={<People />} />
        <Route path="u/:id" element={<Profile />} />
        <Route path="login" element={<Login />} />
        <Route path="*" element={<p>Page not found.</p>} />
      </Route>
    </Routes>
  );
}
