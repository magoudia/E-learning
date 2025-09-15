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
    setError(null)
    try {
      if (!courseId || !amount) {
        setError('Paramètres manquants pour le paiement.')
        return
      }
      if (!method) {
        setError('Veuillez choisir un moyen de paiement.')
        return
      }

      // Brancher selon le moyen de paiement
      const endpoint =
        method === 'card'
          ? '/api/create-checkout-session'
          : method === 'wave'
            ? '/api/create-wave-session'
            : '/api/create-om-session'

      const payload: any = { courseId, amount }
      if (method === 'card') {
        payload.currency = 'xof'
        payload.userId = profile?.id
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || `Erreur serveur (${res.status})`)
      }
      const data = (await res.json()) as { url?: string }
      if (!data.url) throw new Error('URL de redirection Stripe manquante')
      // Rediriger vers le fournisseur
      window.location.href = data.url
    } catch (e: any) {
      setError(e?.message || 'Impossible de démarrer le paiement.')
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-2">Paiement du cours</h1>
      <p className="text-sm text-muted-foreground mb-6">Choisissez votre moyen de paiement préféré et finalisez votre inscription en toute sécurité.</p>

      <div className="mb-6 rounded-lg border bg-white/50 shadow-sm p-4">
        <div className="text-sm text-gray-600 flex items-center justify-between">
          <div>Course ID: <span className="font-mono">{courseId ?? "?"}</span></div>
          <div>Montant: <span className="font-semibold">{amount ? `${amount.toLocaleString()} XOF` : "-"}</span></div>
        </div>
      </div>

      <h2 className="font-semibold mb-3">Moyen de paiement</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <button
          onClick={() => setMethod("wave")}
          className={`border rounded-lg p-5 flex flex-col items-center justify-center gap-3 transition hover:shadow ${method === 'wave' ? 'ring-2 ring-blue-500 bg-blue-50' : 'bg-white'}`}
        >
          <img src="/wave.jpeg" alt="Wave" className="h-8 rounded" />
          <div className="text-sm font-medium">Wave</div>
          <div className="text-xs text-gray-500">Mobile Money</div>
        </button>
        <button
          onClick={() => setMethod("om")}
          className={`border rounded-lg p-5 flex flex-col items-center justify-center gap-3 transition hover:shadow ${method === 'om' ? 'ring-2 ring-orange-500 bg-orange-50' : 'bg-white'}`}
        >
          <img src="/OM.png" alt="Orange Money" className="h-8 rounded" />
          <div className="text-sm font-medium">Orange Money</div>
          <div className="text-xs text-gray-500">Mobile Money</div>
        </button>
        <button
          onClick={() => setMethod("card")}
          className={`border rounded-lg p-5 flex flex-col items-center justify-center gap-3 transition hover:shadow ${method === 'card' ? 'ring-2 ring-green-500 bg-green-50' : 'bg-white'}`}
        >
          <img src="/mixbyyas.jpeg" alt="Carte" className="h-8 rounded object-cover" />
          <div className="text-sm font-medium">Carte bancaire</div>
          <div className="text-xs text-gray-500">Visa, Mastercard</div>
        </button>
      </div>

      {error && (
        <div className="mb-4 text-sm text-red-600">{error}</div>
      )}

      <button
        disabled={disabled}
        onClick={beginPayment}
        className={`px-5 py-2.5 rounded-lg text-white shadow ${disabled ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
      >
        Payer maintenant
      </button>
    </div>
  );
};

export default Checkout;
