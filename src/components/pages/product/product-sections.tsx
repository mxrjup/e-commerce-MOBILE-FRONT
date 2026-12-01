import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Choice } from '@/components/shared/forms/choice';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, getApiErrorMessage } from '@/services/api-client';
import { createProductReviewsApi, reviewCommentLimit, type ProductReviewPage, type ReviewInput } from '@/services/product-reviews-api';
import { ProductGrid } from '@/components/shared/catalog/catalog-products';
import { Icon } from '@/components/shared/ui/icon';
import type { ProductCard } from '@/services/product-list';

const ratings = [1, 2, 3, 4, 5];
const ratingFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  const theme = useTheme();
  return <View accessible accessibilityLabel={`${ratingFormat.format(rating)} sur 5`} style={styles.stars}>
    {ratings.map(star => <Icon key={star} name="star" size={size} color={theme.text} filled={star <= Math.round(rating)} strokeWidth={1.5} />)}
  </View>;
}

export function ProductSection({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.section, { borderTopColor: theme.border }]}>
    <ThemedText accessibilityRole="header" style={Type.heading}>{title}</ThemedText>
    {children}
  </View>;
}

export function ProductReviews({ slug }: { slug: string }) {
  const client = useApi();
  const api = useMemo(() => createProductReviewsApi(client), [client]);
  const { ready, user } = useAuth();
  const theme = useTheme();
  const [request, setRequest] = useState({ page: 0 });
  const [state, setState] = useState<{ request: typeof request; data?: ProductReviewPage; error?: string }>();
  // Les avis prennent de la place : masqués par défaut, la note moyenne reste visible.
  const [showReviews, setShowReviews] = useState(false);

  useEffect(() => {
    let active = true;
    api.list(slug, request.page).then(data => {
      if (active) setState({ request, data });
    }).catch(cause => {
      if (active) setState({ request, error: getApiErrorMessage(cause) });
    });
    return () => { active = false; };
  }, [api, request, slug]);

  const current = state?.request === request ? state : undefined;
  const data = current?.data;
  return <ProductSection title="Avis clients">
    {!current && <View style={styles.row} accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.accent} />
      <ThemedText>Chargement des avis…</ThemedText>
    </View>}
    {current?.error && <>
      <ThemedText accessibilityRole="alert" themeColor="danger">{current.error}</ThemedText>
      <Choice label="Réessayer" onPress={() => setRequest({ page: request.page })} />
      {request.page > 0 && <Choice label="Revenir aux premiers avis" onPress={() => setRequest({ page: 0 })} />}
    </>}
    {data && <>
      {data.averageRating !== null && <View style={styles.row}>
        <ThemedText testID="product-average-rating" style={styles.average}>{ratingFormat.format(data.averageRating)}</ThemedText>
        <View style={styles.averageSide}>
          <Stars rating={data.averageRating} size={16} />
          <ThemedText style={Type.small} themeColor="textMuted">{data.totalReviews} avis</ThemedText>
        </View>
      </View>}
      {data.averageRating === null && <ThemedText style={Type.small} themeColor="textMuted">{data.totalReviews} avis</ThemedText>}
      {data.totalReviews === 0 && <ThemedText>Aucun avis pour ce produit.</ThemedText>}
      {data.totalReviews > 0 && <Choice
        label={showReviews ? 'Masquer les avis' : `Afficher les avis (${data.totalReviews})`}
        onPress={() => setShowReviews(shown => !shown)} />}
      {showReviews && data.reviews.map(review => <View key={review.id} style={[styles.review, { borderColor: theme.border }]}>
        <View style={styles.row}>
          <Stars rating={review.rating} size={13} />
          <ThemedText style={Type.mono} themeColor="textMuted">{dateFormat.format(new Date(review.createdAt))}</ThemedText>
        </View>
        {review.comment && <ThemedText style={Type.body} themeColor="textSecondary">{review.comment}</ThemedText>}
      </View>)}
      {showReviews && <View style={styles.row}>
        {data.page > 0 && <Choice label="Avis précédents" onPress={() => setRequest({ page: data.page - 1 })} />}
        {data.hasNext && <Choice label="Avis suivants" onPress={() => setRequest({ page: data.page + 1 })} />}
        <Choice label="Actualiser les avis" onPress={() => setRequest({ page: 0 })} />
      </View>}
    </>}
    {user ? <ReviewForm key={`${user.sub}-${slug}`} loadMine={() => api.mine(slug)} onSave={async review => {
      const saved = await api.save(slug, review);
      setRequest({ page: 0 });
      return saved;
    }} /> : ready && <ThemedText style={Type.small} themeColor="textMuted">Connectez-vous pour donner votre avis.</ThemedText>}
  </ProductSection>;
}

type SavedReview = { rating: number; comment: string | null };

function ReviewForm({ onSave, loadMine }: {
  onSave: (review: ReviewInput) => Promise<SavedReview>;
  loadMine: () => Promise<SavedReview | null>;
}) {
  const theme = useTheme();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  // Un ref : la reponse arrive apres coup, et doit voir si le client a commence a ecrire entre-temps.
  const touched = useRef(false);

  // Bug 7 : retrouver l'avis deja publie, sans ecraser ce que le client aurait commence a taper.
  useEffect(() => {
    let active = true;
    loadMine()
      .then(review => {
        if (!active || !review || touched.current) return;
        setRating(review.rating);
        setComment(review.comment ?? '');
        setSaved(true);
      })
      .catch(() => { /* Sans son avis, le formulaire reste vide : il peut toujours en publier un. */ });
    return () => { active = false; };
    // Une seule lecture a l'ouverture : le formulaire est recree pour chaque compte et chaque produit (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    setSaving(true);
    setMessage('');
    try {
      const review = await onSave({ rating, comment });
      setRating(review.rating);
      setComment(review.comment ?? '');
      setSaved(true);
      setMessage('Votre avis a été enregistré.');
    } catch (cause) {
      setMessage(cause instanceof ApiError && cause.status === 401
        ? 'Reconnectez-vous pour enregistrer votre avis.'
        : `Votre avis n’a pas pu être enregistré. ${getApiErrorMessage(cause)}`);
    } finally {
      setSaving(false);
    }
  }

  return <View style={[styles.review, { borderColor: theme.border }]}>
    <ThemedText style={Type.button}>Votre avis</ThemedText>
    <View style={styles.row}>{ratings.map(star => <Pressable key={star} accessibilityRole="button"
      accessibilityLabel={`${star} ${star === 1 ? 'étoile' : 'étoiles'} sur 5`}
      accessibilityState={{ selected: star === rating, disabled: saving }} disabled={saving}
      onPress={() => { setRating(star); touched.current = true; setMessage(''); }} style={styles.starButton}>
      <Icon name="star" size={28} color={star <= rating ? theme.accent : theme.borderStrong} filled={star <= rating} strokeWidth={1.5} />
    </Pressable>)}</View>
    <ThemedText style={Type.small} themeColor="textSecondary">Commentaire</ThemedText>
    <TextInput accessibilityLabel="Commentaire" value={comment}
      onChangeText={text => { setComment(text); touched.current = true; setMessage(''); }} multiline maxLength={reviewCommentLimit} editable={!saving}
      style={[Type.body, styles.input, { borderColor: theme.borderStrong, color: theme.text }]} />
    <ThemedText style={[Type.mono, styles.counter]} themeColor="textMuted">{comment.length} / {reviewCommentLimit}</ThemedText>
    <Choice label={saving ? 'Enregistrement…' : saved ? 'Mettre à jour mon avis' : 'Enregistrer mon avis'}
      onPress={save} disabled={saving || rating === 0 || !comment.trim() || comment.length > reviewCommentLimit} />
    {!!message && <ThemedText accessibilityLiveRegion="polite">{message}</ThemedText>}
  </View>;
}

// No accessory: no section at all. Otherwise the same cards as the catalog, compact.
export function ProductAccessories({ accessories }: { accessories: ProductCard[] }) {
  if (!accessories.length) return null;
  return <ProductSection title="Accessoires associés">
    <View style={styles.accessories}><ProductGrid products={accessories} compact /></View>
  </ProductSection>;
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, paddingTop: Spacing.four, gap: Spacing.small },
  accessories: { marginHorizontal: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  stars: { flexDirection: 'row', gap: 1 },
  average: { fontFamily: Type.moneyLarge.fontFamily, fontSize: 34, lineHeight: 40 },
  averageSide: { gap: 2 },
  review: { borderTopWidth: 1, paddingTop: Spacing.small, gap: Spacing.two },
  starButton: { minWidth: ControlSize.touch, minHeight: ControlSize.touch, justifyContent: 'center', alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: Radius.control, padding: Spacing.small, minHeight: 96, textAlignVertical: 'top' },
  counter: { fontSize: 11, textAlign: 'right' },
});
