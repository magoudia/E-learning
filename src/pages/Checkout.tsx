import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

// Simple placeholder UI: lets user choose Wave, Orange Money, or Card and simulates a redirect.
// Currency: XOF (CFA) for Senegal.

type Props = {
  success?: boolean;
  cancel?: boolean;
};

const useQuery = () => new URLSearchParams(useLocation().search);

const Checkout = ({ success, cancel }: Props) => {
  const query = useQuery();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const courseId = query.get("courseId");
  const price = query.get("price");

  const [method, setMethod] = useState<"wave" | "om" | "card" | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = useMemo(() => {
    const p = Number(price);
    return Number.isFinite(p) && p > 0 ? p : undefined;
  }, [price]);

  // Ensure hooks are always called in the same order: move effect outside conditional renders
  useEffect(() => {
    if (!success) return;
    // DEMO: crée directement l'inscription à l'arrivée sur la page succès
    const enroll = async () => {
      if (!courseId) return;
      if (!user) {
        navigate(`/auth`);
        return;
      }
      if (!profile?.id) return;
      try {
        setEnrolling(true);
        setError(null);
        const { error } = await supabase.from('enrollments').insert({
          user_id: profile.id,
          course_id: courseId,
        });
        if (error) throw error;
      } catch (e: any) {
        setError(e?.message ?? 'Inscription échouée.');
      } finally {
        setEnrolling(false);
      }
    };
    enroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [success, courseId, user?.id, profile?.id]);

  if (success) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <h1 className="text-2xl font-semibold mb-2">Paiement réussi</h1>
        <p className="mb-2">Mode démonstration: vous êtes inscrit automatiquement au cours.</p>
        {enrolling && <p className="text-sm text-muted-foreground mb-4">Création de l'inscription...</p>}
        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
        <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={() => navigate("/me/courses")}>Voir mes cours</button>
      </div>
    );
  }

  if (cancel) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <h1 className="text-2xl font-semibold mb-2">Paiement annulé</h1>
        <p className="mb-4">Votre paiement a été annulé. Vous pouvez réessayer à tout moment.</p>
        <button className="px-4 py-2 bg-gray-200 rounded" onClick={() => navigate(`/checkout?courseId=${courseId ?? ''}&price=${price ?? ''}`)}>Revenir au paiement</button>
      </div>
    );
  }

  const disabled = !courseId || !amount || !method;

  const beginPayment = async () => {
    // TODO: call Supabase Edge Function to create order and get provider redirect URL.
    // For now, simulate redirect to success.
    // navigate(`/checkout/success?orderId=...`)
    const qs = new URLSearchParams();
    if (courseId) qs.set('courseId', courseId);
    if (amount) qs.set('price', String(amount));
    navigate(`/checkout/success?${qs.toString()}`);
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-semibold mb-4">Paiement du cours</h1>
      <div className="mb-4 text-sm text-gray-600">
        <div>Course ID: <span className="font-mono">{courseId ?? "?"}</span></div>
        <div>Montant: <span className="font-semibold">{amount ? `${amount.toLocaleString()} XOF` : "-"}</span></div>
      </div>

      <h2 className="font-medium mb-2">Choisissez un moyen de paiement</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <button
          onClick={() => setMethod("wave")}
          className={`border rounded p-4 flex items-center justify-center gap-2 hover:bg-blue-50 ${method === 'wave' ? 'ring-2 ring-blue-500' : ''}`}
        >
          <img src="/wave.jpeg" alt="Wave" className="h-6" />
          <span>Wave</span>
        </button>
        <button
          onClick={() => setMethod("om")}
          className={`border rounded p-4 flex items-center justify-center gap-2 hover:bg-orange-50 ${method === 'om' ? 'ring-2 ring-orange-500' : ''}`}
        >
          <img src="/OM.png" alt="Orange Money" className="h-6" />
          <span>Orange Money</span>
        </button>
        <button
          onClick={() => setMethod("card")}
          className={`border rounded p-4 flex items-center justify-center gap-2 hover:bg-green-50 ${method === 'card' ? 'ring-2 ring-green-500' : ''}`}
        >
          <img src="/mixbyyas.jpeg" alt="Carte" className="h-6" />
          <span>Carte</span>
        </button>
      </div>

      <button
        disabled={disabled}
        onClick={beginPayment}
        className={`px-4 py-2 rounded text-white ${disabled ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
      >
        Payer maintenant
      </button>
    </div>
  );
};

export default Checkout;
