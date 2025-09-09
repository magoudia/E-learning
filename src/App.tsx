import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import RequireAuth from "@/components/RequireAuth";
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
import AdminNotifications from "./pages/AdminNotifications";
import LessonQuizManage from "./pages/LessonQuizManage";
import TakeQuiz from "./pages/TakeQuiz";
import Profile from "./pages/Profile";
import Checkout from "./pages/Checkout";
import Notifications from "./pages/Notifications";
import UpdatePassword from "./pages/UpdatePassword";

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
            <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="/courses/new" element={<RequireAuth><CourseNew /></RequireAuth>} />
            <Route path="/courses" element={<CoursesList />} />
            <Route path="/courses/:id" element={<CourseDetail />} />
            <Route path="/me/courses" element={<RequireAuth><MyCourses /></RequireAuth>} />
            <Route path="/courses/:id/manage" element={<RequireAuth><CourseStructureManage /></RequireAuth>} />
            <Route path="/lessons/:id" element={<RequireAuth><LessonView /></RequireAuth>} />
            <Route path="/admin/categories" element={<RequireAuth><AdminCategories /></RequireAuth>} />
            <Route path="/admin/courses" element={<RequireAuth><AdminCourses /></RequireAuth>} />
            <Route path="/admin/courses/new" element={<RequireAuth><CourseWizard /></RequireAuth>} />
            <Route path="/admin/users" element={<RequireAuth><AdminUsers /></RequireAuth>} />
            <Route path="/admin/notifications" element={<RequireAuth><AdminNotifications /></RequireAuth>} />
            <Route path="/lessons/:id/quiz" element={<RequireAuth><LessonQuizManage /></RequireAuth>} />
            <Route path="/quiz/:id" element={<RequireAuth><TakeQuiz /></RequireAuth>} />
            <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
            <Route path="/checkout/success" element={<RequireAuth><Checkout success /></RequireAuth>} />
            <Route path="/checkout/cancel" element={<RequireAuth><Checkout cancel /></RequireAuth>} />
            <Route path="/update-password" element={<UpdatePassword />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

