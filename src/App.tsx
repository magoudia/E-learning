import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import "./i18n";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import CourseNew from "./pages/CourseNew";
import CoursesList from "./pages/CoursesList";
import CourseDetail from "./pages/CourseDetail";
import MyCourses from "./pages/MyCourses";
import CourseStructureManage from "./pages/CourseStructureManage";
import LessonView from "./pages/LessonView";
import AdminCategories from "./pages/AdminCategories";
import CourseWizard from "./pages/CourseWizard";
import AdminUsers from "./pages/AdminUsers";
import AdminCourses from "./pages/AdminCourses";
import LessonQuizManage from "./pages/LessonQuizManage";
import TakeQuiz from "./pages/TakeQuiz";
import Profile from "./pages/Profile";
import Checkout from "./pages/Checkout";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/courses/new" element={<CourseNew />} />
            <Route path="/courses" element={<CoursesList />} />
            <Route path="/courses/:id" element={<CourseDetail />} />
            <Route path="/me/courses" element={<MyCourses />} />
            <Route path="/courses/:id/manage" element={<CourseStructureManage />} />
            <Route path="/lessons/:id" element={<LessonView />} />
            <Route path="/admin/categories" element={<AdminCategories />} />
            <Route path="/admin/courses" element={<AdminCourses />} />
            <Route path="/admin/courses/new" element={<CourseWizard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/lessons/:id/quiz" element={<LessonQuizManage />} />
            <Route path="/quiz/:id" element={<TakeQuiz />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/checkout/success" element={<Checkout success />} />
            <Route path="/checkout/cancel" element={<Checkout cancel />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

