import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Heart, MessageCircle, Pencil, Scissors, Send, Square, Store, Trash2, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/lib/imageMeta";
import { StaffFace } from "@/components/staff/StaffNameAvatar";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  useAddImageComment,
  useDeleteImageComment,
  useImageComments,
  useUpdateImageComment,
  type EntityImage,
} from "@/hooks/useEntityImages";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useImageViewers, useRecordImageView } from "@/hooks/useImageEngagement";
import { thumbUrl, THUMB_FULL } from "@/lib/imageThumb";
import { dayBadgeClass } from "@/lib/dayColor";
import { AnnotatableImage, type ImageRegion } from "@/components/images/AnnotatableImage";
import { useCreateCutout } from "@/hooks/useImageCutouts";
import { useLibraryImage } from "@/hooks/useImageLibrary";
import ImageClassifySheet from "@/components/images/ImageClassifySheet";
import ImageSourceLinks from "@/components/images/ImageSourceLinks";
import { toast } from "sonner";

type Props = {
  images: EntityImage[];
  /** Index i images-listan, eller null när galleriet är stängt */
  index: number | null;
  onIndexChange: (i: number) => void;
  onClose: () => void;
  title?: string;
  editable?: boolean;
  onSaveCaption?: (id: string, caption: string | null) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, favorite: boolean) => void;
  /** Etikett för var bilden kommer ifrån (t.ex. butiksnamn) — visas ovanpå bilden. */
  sourceLabelOf?: (image: EntityImage) => string | null | undefined;
};

/** "Idag 14:05", "Igår 09:12" eller "Tisdag 16 sep 08:20" — när bilden lades ut. */
function uploadedWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const today = new Date();
  if (sameDay(d, today)) return `Idag ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, yesterday)) return `Igår ${time}`;
  const weekday = d.toLocaleDateString("sv-SE", { weekday: "long" });
  const date = d.toLocaleDateString("sv-SE", { day: "numeric", month: "short" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date} ${time}`;
}


/** Helskärmsgalleri: pilnavigering (desktop), Instagram-liknande swipe-karusell (mobil) och kommentarschatt. */
export function ImageLightbox({
  images,
  index,
  onIndexChange,
  onClose,
  title = "Bild",
  editable = false,
  onSaveCaption,
  favoriteIds = [],
  onToggleFavorite,
  sourceLabelOf,
}: Props) {
  const open = index !== null && index >= 0 && index < images.length;
  const current = open ? images[index as number] : null;
  const isMobile = useIsMobile();
  const sourceLabel = current ? sourceLabelOf?.(current) : null;
  const [caption, setCaption] = useState("");
  const [captionEditing, setCaptionEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  /** Markeringsläge: rutnätet ligger över bilden och man väljer en del av den. */
  const [markMode, setMarkMode] = useState(false);
  const [pendingRegion, setPendingRegion] = useState<ImageRegion | null>(null);
  const [regionDraft, setRegionDraft] = useState("");
  /** Utklipp: den markerade delen sparas som en egen bild, med eget namn. */
  const [cutMode, setCutMode] = useState(false);
  const [cutTitle, setCutTitle] = useState("");
  const [cutAsResource, setCutAsResource] = useState(true);
  const createCutout = useCreateCutout();
  /** Den markerade delen man just tittar på, så rutan lyser upp i bilden. */
  const [activeMark, setActiveMark] = useState<string | null>(null);
  /** Alla markeringar syns bara när man bett om det; annars visas bara den man tryckt på. */
  const [showMarks, setShowMarks] = useState(false);
  /** Redigera bildens namn, beskrivning, taggar och var den hör hemma. */
  const [editOpen, setEditOpen] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const draftRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<number | null>(null);
  const { staff } = useStaffAuth();
  const { data: comments = [], isLoading: loadingComments } = useImageComments(current?.id);
  const addComment = useAddImageComment();
  const editComment = useUpdateImageComment();
  const delComment = useDeleteImageComment();
  const listRef = useRef<HTMLDivElement>(null);
  const { data: libraryImage } = useLibraryImage(editOpen ? current?.id : null);

  useEffect(() => {
    setCaption(current?.caption || "");
    setCaptionEditing(false);
    setDraft("");
  }, [current?.id, current?.caption]);

  useEffect(() => {
    if (!open) setCommentsOpen(false);
  }, [open]);

  useEffect(() => {
    setMarkMode(false);
    setPendingRegion(null);
    setRegionDraft("");
    setActiveMark(null);
    setShowMarks(false);
  }, [current?.id]);

  /** Kommentarer som pekar på en del av bilden, numrerade i den ordning de skrevs. */
  const marks = useMemo(
    () =>
      comments
        .filter((c) => c.region_w != null && c.region_h != null)
        .map((c, i) => ({
          id: c.id,
          number: i + 1,
          label: `${c.author_name}: ${c.body}`,
          region: {
            x: Number(c.region_x ?? 0),
            y: Number(c.region_y ?? 0),
            w: Number(c.region_w ?? 0),
            h: Number(c.region_h ?? 0),
          },
        })),
    [comments],
  );
  const markNumber = useMemo(() => new Map(marks.map((m) => [m.id, m.number])), [marks]);
  /** Rutorna som ritas i bilden: alla när man valt det, annars bara den man tryckt på. */
  const visibleMarks = useMemo(
    () => (showMarks ? marks : marks.filter((m) => m.id === activeMark)),
    [marks, showMarks, activeMark],
  );

  const saveRegionComment = async () => {
    const v = regionDraft.trim();
    if (!v || !current || !pendingRegion) return;
    await addComment.mutateAsync({ imageId: current.id, body: v, region: pendingRegion });
    setRegionDraft("");
    setPendingRegion(null);
    setMarkMode(false);
    setCommentsOpen(true);
  };

  /** Sparar den markerade delen som en egen bild, och saken om man vill. */
  const saveCutout = async () => {
    const name = cutTitle.trim();
    if (!name || !current || !pendingRegion) return;
    try {
      await createCutout.mutateAsync({
        sourceMediaId: current.id,
        sourceUrl: current.url,
        region: pendingRegion,
        title: name,
        createResource: cutAsResource,
      });
      toast.success(cutAsResource ? `${name} finns nu som sak med bild` : "Utsnittet är sparat som egen bild");
      setCutTitle("");
      setPendingRegion(null);
      setMarkMode(false);
      setCutMode(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte klippa ut bilden");
    }
  };

  const openMark = (id: string) => {
    setActiveMark((v) => (v === id ? null : id));
    setCommentsOpen(true);
  };

  /** Liten knapp i hörnet: visa alla markeringar, eller ta bort dem från bilden. */
  const marksToggle = marks.length > 0 && !pendingRegion && !markMode && (
    <button
      type="button"
      onClick={() => {
        if (showMarks || activeMark) {
          setShowMarks(false);
          setActiveMark(null);
        } else {
          setShowMarks(true);
        }
      }}
      className="absolute bottom-2 right-2 z-20 flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/85 px-3 text-[11px] font-semibold text-foreground shadow backdrop-blur"
    >
      <Square className="h-4 w-4" />
      {showMarks || activeMark ? "Avmarkera alla" : `Visa markeringar (${marks.length})`}
    </button>
  );


  /** Knapparna nedtill i bilden: markera en del, och redigera bildens uppgifter. */
  const markButton = !pendingRegion && (
    <div className="absolute bottom-2 left-2 z-20 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-1.5">
      <button
        type="button"
        aria-label={markMode ? "Avbryt markering i bilden" : "Markera en del av bilden"}
        onClick={() => {
          setPendingRegion(null);
          setMarkMode((v) => !v);
        }}
        className={cn(
          "flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold shadow backdrop-blur",
          markMode
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background/85 text-foreground",
        )}
      >
        <Square className="h-4 w-4" />
        {markMode ? "Tryck eller dra i bilden" : "Markera i bilden"}
      </button>
      <button
        type="button"
        aria-label="Redigera bilden och uppgifterna om den"
        onClick={() => setEditOpen(true)}
        className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/85 px-3 text-[11px] font-semibold text-foreground shadow backdrop-blur"
      >
        <Pencil className="h-4 w-4" />
        Redigera
      </button>
    </div>
  );

  /**
   * Liten ruta där man antingen skriver en kommentar på den markerade delen
   * eller klipper ut den till en egen bild — och då kan skapa saken direkt.
   */
  const regionComposer = pendingRegion && (
    <div className="absolute inset-x-2 bottom-2 z-30 rounded-xl border border-border bg-background/95 p-2.5 shadow-lg backdrop-blur">
      <div className="flex gap-1.5 pb-2">
        <Button
          size="sm"
          variant={cutMode ? "outline" : "default"}
          className="h-7 text-[11px]"
          onClick={() => setCutMode(false)}
        >
          Kommentar
        </Button>
        <Button
          size="sm"
          variant={cutMode ? "default" : "outline"}
          className="h-7 text-[11px]"
          onClick={() => setCutMode(true)}
        >
          <Scissors className="mr-1 h-3.5 w-3.5" />
          Klipp ut till egen bild
        </Button>
      </div>
      {cutMode ? (
        <>
          <Input
            autoFocus
            value={cutTitle}
            onChange={(e) => setCutTitle(e.target.value)}
            placeholder="Vad är det? T.ex. Hammare"
            className="h-9 text-sm"
          />
          <label className="flex items-center gap-2 pt-2 text-[11px] text-muted-foreground">
            <input
              type="checkbox"
              checked={cutAsResource}
              onChange={(e) => setCutAsResource(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            Skapa saken i registret Utrustning &amp; material
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[11px]"
              onClick={() => {
                setPendingRegion(null);
                setCutTitle("");
              }}
            >
              Avbryt
            </Button>
            <Button
              size="sm"
              className="h-8 text-[11px]"
              disabled={!cutTitle.trim() || createCutout.isPending}
              onClick={() => void saveCutout()}
            >
              {createCutout.isPending ? "Sparar…" : "Spara utsnittet"}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Textarea
            autoFocus
            value={regionDraft}
            onChange={(e) => setRegionDraft(e.target.value)}
            placeholder="Vad gäller det här i bilden?"
            className="min-h-[60px] text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[11px]"
              onClick={() => {
                setPendingRegion(null);
                setRegionDraft("");
              }}
            >
              Avbryt
            </Button>
            <Button
              size="sm"
              className="h-8 text-[11px]"
              disabled={!regionDraft.trim() || addComment.isPending}
              onClick={() => void saveRegionComment()}
            >
              Spara kommentar
            </Button>
          </div>
        </>
      )}
    </div>
  );

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [comments.length, current?.id, commentsOpen]);

  // Buntar kommentarer per person i följd (chatt-stil)
  const groups = useMemo(() => {
    const out: { author: string; userId: string | null; items: typeof comments }[] = [];
    comments.forEach((c) => {
      const last = out[out.length - 1];
      if (last && last.author === c.author_name && last.userId === c.user_id) last.items.push(c);
      else out.push({ author: c.author_name, userId: c.user_id, items: [c] });
    });
    return out;
  }, [comments]);

  const go = (delta: number) => {
    if (index === null || images.length === 0) return;
    const next = (index + delta + images.length) % images.length;
    onIndexChange(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      // Skriver man i en ruta med text ska pilarna flytta markören, inte bilden.
      const typing =
        !!el &&
        (el.isContentEditable ||
          ((el.tagName === "INPUT" || el.tagName === "TEXTAREA") &&
            !!(el as HTMLInputElement | HTMLTextAreaElement).value));
      if (typing) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, images.length]);

  // Håller karusellen i synk när index ändras utifrån (t.ex. öppning)
  useEffect(() => {
    if (!isMobile || !open) return;
    const el = trackRef.current;
    if (!el) return;
    const target = (index as number) * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) > 4) el.scrollTo({ left: target, behavior: "auto" });
  }, [isMobile, open, index]);

  const onTrackScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      if (i !== index && i >= 0 && i < images.length) onIndexChange(i);
    }, 90);
  }, [index, images.length, onIndexChange]);

  const saveCaption = () => {
    if (!current || !onSaveCaption) return;
    const v = caption.trim();
    if (v !== (current.caption || "")) onSaveCaption(current.id, v || null);
  };

  const send = async () => {
    const v = draft.trim();
    if (!v || !current) return;
    setDraft("");
    draftRef.current?.focus();
    await addComment.mutateAsync({ imageId: current.id, body: v });
  };

  const saveEdit = async (id: string) => {
    const v = editDraft.trim();
    if (!v || !current) return;
    setEditId(null);
    await editComment.mutateAsync({ id, imageId: current.id, body: v });
  };

  const isFav = !!current && favoriteIds.includes(current.id);

  // Registrera att personen sett bilden, och visa ansiktena på alla som sett den.
  const recordView = useRecordImageView();
  const { data: viewers = [] } = useImageViewers(current?.id);
  const seenId = current?.id;
  useEffect(() => {
    if (!open || !seenId) return;
    recordView.mutate(seenId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seenId]);

  const seenBy = viewers.length > 0 && (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-muted-foreground">Sett av</span>
      {viewers.slice(0, 10).map((v) => (
        <span key={v.id} title={v.viewer_name ?? "Okänd person"} className="inline-flex items-center">
          <StaffFace name={v.viewer_name} className="h-6 w-6 text-[9px] ring-1 ring-background" />
        </span>
      ))}
      {viewers.length > 10 && (
        <span className="text-[11px] text-muted-foreground">+{viewers.length - 10} till</span>
      )}
    </div>
  );

  const commentList = (
    <>
      <div
        ref={listRef}
        className={cn(
          "overflow-y-auto overscroll-contain p-3 space-y-3 [-webkit-overflow-scrolling:touch]",
          isMobile ? "flex-1 min-h-0" : "flex-1 min-h-[180px]"
        )}
      >


        {loadingComments ? (
          <p className="text-xs text-muted-foreground">Laddar…</p>
        ) : groups.length === 0 ? (
          <p className="text-xs text-muted-foreground">Inga kommentarer ännu — skriv den första.</p>
        ) : (

          groups.map((g, gi) => {
            const mine = !!staff && g.userId === staff.user_id;
            return (
              <div key={gi} className="space-y-1.5">
                {g.items.map((c, ci) => (
                  <div
                    key={c.id}
                    role={markNumber.has(c.id) ? "button" : undefined}
                    tabIndex={markNumber.has(c.id) ? 0 : undefined}
                    onClick={() => {
                      if (editId === c.id) return;
                      if (markNumber.has(c.id)) setActiveMark(c.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && markNumber.has(c.id)) setActiveMark(c.id);
                    }}
                    className={cn(
                      "group flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      activeMark === c.id
                        ? "border-primary bg-primary/5"
                        : "border-border/60 bg-card hover:bg-muted/60",
                      markNumber.has(c.id) && "cursor-pointer",
                    )}
                  >
                    {ci === 0 ? (
                      <StaffFace name={g.author} className="mt-0.5 h-8 w-8 shrink-0 text-[10px]" />
                    ) : (
                      <span className="mt-0.5 h-8 w-8 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      {ci === 0 && (
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-foreground">{g.author}</p>
                          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                            {new Date(c.created_at).toLocaleTimeString("sv-SE", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      )}
                      {editId === c.id ? (
                        <div className="mt-1 flex items-center gap-1">
                          <Input
                            value={editDraft}
                            autoFocus
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void saveEdit(c.id);
                              } else if (e.key === "Escape") {
                                setEditId(null);
                              }
                            }}
                            className="h-8 text-xs"
                          />
                          <button
                            type="button"
                            aria-label="Spara ändring"
                            onClick={() => void saveEdit(c.id)}
                            className="text-primary"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Avbryt"
                            onClick={() => setEditId(null)}
                            className="text-muted-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="mt-0.5 break-words text-sm leading-snug text-foreground">
                            {markNumber.has(c.id) && (
                              <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary align-middle text-[10px] font-semibold text-primary-foreground">
                                {markNumber.get(c.id)}
                              </span>
                            )}
                            {c.body}
                          </p>
                          {ci > 0 && (
                            <span className="mt-0.5 block font-mono text-[10px] tabular-nums text-muted-foreground">
                              {new Date(c.created_at).toLocaleTimeString("sv-SE", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          )}
                          {c.edited_at && (
                            <span className="mt-0.5 block text-[10px] italic text-muted-foreground">
                              Redigerad av {c.edited_by_name || "okänd"}{" "}
                              <span className="font-mono tabular-nums not-italic">
                                {new Date(c.edited_at).toLocaleString("sv-SE", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    {mine && editId !== c.id && (
                      <div
                        className={cn(
                          "shrink-0 flex-col gap-1.5 pt-0.5",
                          isMobile ? "flex" : "hidden group-hover:flex",
                        )}
                      >
                        <button
                          type="button"
                          aria-label="Redigera kommentar"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditId(c.id);
                            setEditDraft(c.body);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Ta bort kommentar"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (current) delComment.mutate({ id: c.id, imageId: current.id });
                          }}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>
      <div className="border-t p-2 flex items-center gap-1.5">
        <Input
          ref={draftRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          enterKeyHint="send"
          autoComplete="off"
          placeholder="Skriv en kommentar…"
          className={cn("h-9", isMobile ? "text-base" : "h-8 text-xs")}
        />
        <Button
          size="icon"
          className={cn("shrink-0", isMobile ? "h-9 w-9" : "h-8 w-8")}
          aria-label="Skicka kommentar"
          disabled={!draft.trim() || addComment.isPending}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => void send()}
        >
          <Send className="h-3.5 w-3.5" />
        </Button>
      </div>

    </>
  );

  const captionEditedMeta = current?.caption_edited_at ? (
    <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
      <Pencil className="h-2.5 w-2.5 shrink-0" />
      Redigerad av {current.caption_edited_by_name || "okänd"} ·{" "}
      <span className="font-mono tabular-nums">
        {new Date(current.caption_edited_at).toLocaleString("sv-SE", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </span>
    </p>
  ) : null;

  const captionMeta = current && (
    <div className="space-y-1">
      {editable && captionEditing ? (
        <div className="space-y-1.5">
          <Textarea
            autoFocus
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                saveCaption();
                setCaptionEditing(false);
              } else if (e.key === "Escape") {
                setCaption(current.caption || "");
                setCaptionEditing(false);
              }
            }}
            placeholder="Skriv en bildtext…"
            rows={2}
            className={cn(
              "min-h-[56px] resize-none rounded-xl leading-snug",
              isMobile ? "text-base" : "text-xs"
            )}
          />
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className={cn("text-xs", isMobile ? "h-9" : "h-7")}
              onClick={() => {
                setCaption(current.caption || "");
                setCaptionEditing(false);
              }}
            >
              Avbryt
            </Button>
            <Button
              size="sm"
              className={cn("text-xs", isMobile ? "h-9" : "h-7")}
              disabled={caption.trim() === (current.caption || "")}
              onClick={() => {
                saveCaption();
                setCaptionEditing(false);
              }}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Spara
            </Button>
          </div>
        </div>
      ) : (
        <div className="group flex items-start gap-1.5">
          <p
            className={cn(
              "min-w-0 flex-1 whitespace-pre-wrap break-words leading-snug",
              current.caption
                ? isMobile
                  ? "text-sm text-foreground"
                  : "text-xs text-foreground"
                : "text-xs italic text-muted-foreground"
            )}
          >
            {current.caption || (editable ? "Lägg till en bildtext…" : "—")}
          </p>
          {editable && (
            <Button
              size="icon"
              variant="ghost"
              aria-label="Redigera bildtext"
              onClick={() => {
                setCaption(current.caption || "");
                setCaptionEditing(true);
              }}
              className={cn(
                "shrink-0 rounded-full text-muted-foreground transition-opacity hover:text-foreground",
                isMobile ? "h-8 w-8" : "h-6 w-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              )}
            >
              <Pencil className={isMobile ? "h-4 w-4" : "h-3 w-3"} />
            </Button>
          )}
        </div>
      )}
      {captionEditedMeta}
    </div>
  );


  const uploaderMeta = current && (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center gap-2">
        <StaffFace name={current.uploaded_by_name} className="h-14 w-14 bg-primary/10 text-sm text-primary" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground truncate">
            {current.uploaded_by_name || "Okänd uppladdare"}
          </p>
          <p className="text-[10px] text-muted-foreground font-mono tabular-nums">
            {new Date(current.created_at).toLocaleString("sv-SE", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>
      <ImageSourceLinks imageId={current.id} onNavigate={onClose} />
    </div>
  );


  // ---------- Mobil: Instagram-liknande swipe-karusell ----------
  if (isMobile) {
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (!o) {
            setCaptionEditing(false);
            onClose();
          }
        }}

      >
        <DialogContent className="max-w-full h-[100vh] supports-[height:100svh]:h-[100svh] w-screen rounded-none border-0 p-0 gap-0 overflow-hidden bg-background">
          <DialogHeader className="sr-only">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Helskärmsvisning av bilder med kommentarer</DialogDescription>
          </DialogHeader>

          {current && (
            <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
              {/* Karusell – bilderna hänger ihop och snappar */}
              <div className="relative flex-1 min-h-[30vh] supports-[height:100svh]:min-h-[30svh] bg-black">

                <div
                  ref={trackRef}
                  onScroll={onTrackScroll}
                  className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {images.map((img) => (
                    <div key={img.id} className="h-full w-full shrink-0 snap-center flex items-center justify-center">
                      {img.id === current.id ? (
                        <AnnotatableImage
                          src={thumbUrl(img.url, THUMB_FULL)}
                          alt={img.caption || title}
                          imgClassName="max-h-full max-w-full object-contain"
                          marks={visibleMarks}
                          markMode={markMode}
                          activeId={activeMark}
                          onRegion={(r) => setPendingRegion(r)}
                          onOpenMark={openMark}
                        />
                      ) : (
                        <img
                          src={thumbUrl(img.url, THUMB_FULL)}
                          alt={img.caption || title}
                          className="max-h-full w-full object-contain select-none"
                          draggable={false}
                          loading="lazy"
                          decoding="async"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {images.length > 1 && (
                  <div className="pointer-events-none absolute bottom-14 left-0 right-0 flex items-center justify-center gap-1.5">
                    {images.slice(0, 12).map((img, i) => (
                      <span
                        key={img.id}
                        className={cn(
                          "h-1.5 rounded-full transition-all",
                          i === index ? "w-4 bg-white" : "w-1.5 bg-white/50"
                        )}
                      />
                    ))}
                  </div>
                )}

                {markButton}
                {marksToggle}
                {regionComposer}

                <DialogClose asChild>
                  <button
                    type="button"
                    aria-label="Stäng bildfönstret"
                    className="absolute top-2 right-2 z-20 h-10 w-10 rounded-full bg-background/85 text-foreground backdrop-blur border border-border flex items-center justify-center"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </DialogClose>

                <div className="absolute top-2 left-2 flex max-w-[80%] flex-wrap items-center gap-1.5">
                  <span className={cn("rounded px-2 py-0.5 text-[11px] font-semibold shadow", dayBadgeClass(current.created_at))}>
                    {uploadedWhen(current.created_at)}
                  </span>
                  <span className="rounded bg-background/80 px-2 py-0.5 font-mono tabular-nums text-[11px] text-foreground backdrop-blur">
                    {(index as number) + 1} / {images.length}
                  </span>
                  {sourceLabel && (
                    <span className="flex min-w-0 items-center gap-1 rounded bg-background/90 px-2 py-0.5 text-[11px] font-semibold text-foreground backdrop-blur">
                      <Store className="h-3 w-3 shrink-0 text-primary" />
                      <span className="truncate">{sourceLabel}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Bild + bildtext är det viktiga; kommentarer bakom ikon */}
              <div className="shrink-0 border-t p-3 space-y-2 max-h-[34vh] supports-[height:100svh]:max-h-[34svh] overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
                <div className="flex items-center justify-between gap-2">
                  {uploaderMeta}
                  <div className="flex items-center gap-1">
                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-label={isFav ? "Ta bort favorit" : "Favoritmarkera bild"}
                        onClick={() => onToggleFavorite(current.id, !isFav)}
                        className={cn(
                          "h-10 w-10 rounded-full flex items-center justify-center",
                          isFav ? "text-rose-500" : "text-muted-foreground"
                        )}
                      >
                        <Heart className={cn("h-5 w-5", isFav && "fill-current")} />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Visa kommentarer"
                      onClick={() => setCommentsOpen(true)}
                      className="relative h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground"
                    >
                      <MessageCircle className="h-5 w-5" />
                      {comments.length > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-primary px-1 text-[9px] font-semibold leading-4 text-primary-foreground">
                          {comments.length}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
                {captionMeta}
                {seenBy}
              </div>

              {/* Kommentarer som Instagram-sheet över bilden */}
              {commentsOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Stäng kommentarer"
                    onClick={() => setCommentsOpen(false)}
                    className="absolute inset-0 z-30 bg-black/40"
                  />
                  <div className="absolute inset-x-0 bottom-0 z-40 flex max-h-[70vh] supports-[height:100svh]:max-h-[70svh] min-h-[45vh] supports-[height:100svh]:min-h-[45svh] pb-[env(safe-area-inset-bottom)] flex-col rounded-t-2xl border-t bg-background shadow-2xl">
                    <div className="flex items-center justify-between px-3 pt-2 pb-1.5">
                      <span className="mx-auto h-1 w-10 rounded-full bg-muted-foreground/30" />
                    </div>
                    <div className="flex items-center justify-between border-b px-3 pb-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {comments.length === 0 ? (
                          "Kommentarer"
                        ) : (
                          <>
                            Kommentarer{" "}
                            <span className="font-mono tabular-nums">({comments.length})</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        aria-label="Stäng kommentarer"
                        onClick={() => setCommentsOpen(false)}
                        className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {commentList}
                  </div>
                </>
              )}


            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  // ---------- Desktop ----------
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setCaptionEditing(false);
          onClose();
        }
      }}

    >
      <DialogContent className="max-w-6xl p-0 gap-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Helskärmsvisning av bilder med kommentarer</DialogDescription>
        </DialogHeader>

        {current && (
          <div className="grid md:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <div
                className="relative bg-black/90 flex items-center justify-center select-none"
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  touchStart.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  const s = touchStart.current;
                  touchStart.current = null;
                  if (!s) return;
                  const t = e.changedTouches[0];
                  const dx = t.clientX - s.x;
                  const dy = t.clientY - s.y;
                  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
                }}
              >
                <AnnotatableImage
                  src={thumbUrl(current.url, THUMB_FULL)}
                  alt={current.caption || title}
                  imgClassName="max-h-[70vh] max-w-full object-contain"
                  marks={visibleMarks}
                  markMode={markMode}
                  activeId={activeMark}
                  onRegion={(r) => setPendingRegion(r)}
                  onOpenMark={openMark}
                />

                {markButton}
                {marksToggle}
                {regionComposer}

                {images.length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label="Föregående bild"
                      onClick={() => go(-1)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full opacity-80 hover:opacity-100"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label="Nästa bild"
                      onClick={() => go(1)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full opacity-80 hover:opacity-100"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </>
                )}

                {onToggleFavorite && (
                  <button
                    type="button"
                    aria-label={isFav ? "Ta bort favorit" : "Favoritmarkera bild"}
                    onClick={() => onToggleFavorite(current.id, !isFav)}
                    className={cn(
                      "absolute top-2 right-14 h-8 w-8 rounded-full bg-background/85 backdrop-blur border flex items-center justify-center",
                      isFav ? "text-rose-500 border-rose-400" : "text-muted-foreground border-border"
                    )}
                  >
                    <Heart className={cn("h-4 w-4", isFav && "fill-current")} />
                  </button>
                )}

                <DialogClose asChild>
                  <button
                    type="button"
                    aria-label="Stäng bildfönstret"
                    className="absolute top-2 right-2 z-20 h-9 w-9 rounded-full bg-background/85 text-foreground backdrop-blur border border-border flex items-center justify-center hover:bg-background"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </DialogClose>

                <div className="absolute top-2 left-2 flex max-w-[70%] flex-wrap items-center gap-1.5">
                  <span className={cn("rounded px-2 py-1 text-xs font-semibold shadow", dayBadgeClass(current.created_at))}>
                    {uploadedWhen(current.created_at)}
                  </span>
                  {sourceLabel && (
                    <span className="flex min-w-0 items-center gap-1 rounded bg-background/90 px-2 py-1 text-xs font-semibold text-foreground backdrop-blur border border-border">
                      <Store className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">{sourceLabel}</span>
                    </span>
                  )}
                </div>

                <span className="absolute bottom-2 right-2 rounded bg-background/80 px-2 py-0.5 font-mono tabular-nums text-[11px] text-foreground backdrop-blur">
                  {(index as number) + 1} / {images.length}
                </span>
              </div>

              <div className="p-3 space-y-2 border-t">
                {uploaderMeta}
                {captionMeta}
                {seenBy}
                <p className="text-[10px] text-muted-foreground">
                  Bläddra med piltangenterna eller swipa på mobil.
                </p>
              </div>
            </div>

            {/* Kommentarschatt */}
            <div className="flex flex-col border-t md:border-t-0 md:border-l max-h-[80vh] md:max-h-none">
              <div className="px-3 py-2 border-b">
                <p className="text-xs font-heading font-bold text-foreground">Kommentarer</p>
                <p className="text-[10px] text-muted-foreground font-mono tabular-nums">
                  {comments.length} {comments.length === 1 ? "kommentar" : "kommentarer"}
                </p>
              </div>
              {commentList}
            </div>
          </div>
        )}
      </DialogContent>

      {/* Redigera bildens namn, beskrivning, taggar och var den hör hemma */}
      <ImageClassifySheet image={libraryImage ?? null} open={editOpen} onOpenChange={setEditOpen} />
    </Dialog>
  );
}
