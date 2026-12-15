"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { removeAvatarAction, updateAvatarAction } from "@/app/my-profile/actions";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toaster";

const FRAME = 256;
const OUTPUT = 400;
const MAX_ORIGINAL_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

function clamp(value: number, max: number) {
  return Math.max(-max, Math.min(max, value));
}

type Source = { url: string; width: number; height: number };

export function AvatarUploader({ avatarUrl, name }: { avatarUrl: string | null; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [source, setSource] = useState<Source | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const baseScale = source ? Math.max(FRAME / source.width, FRAME / source.height) : 1;
  const scale = baseScale * zoom;
  const displayWidth = source ? source.width * scale : 0;
  const displayHeight = source ? source.height * scale : 0;
  const maxX = Math.max(0, (displayWidth - FRAME) / 2);
  const maxY = Math.max(0, (displayHeight - FRAME) / 2);
  const offsetX = clamp(offset.x, maxX);
  const offsetY = clamp(offset.y, maxY);
  const imageLeft = FRAME / 2 + offsetX - displayWidth / 2;
  const imageTop = FRAME / 2 + offsetY - displayHeight / 2;

  function clearSource() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSource(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    if (inputRef.current) inputRef.current.value = "";
  }

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED.has(file.type)) {
      setError("Use a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
      setError("This image is too large. Please choose one under 5 MB.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      setSource({ url, width: image.naturalWidth, height: image.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("We couldn't read that image. Please try another file.");
    };
    image.src = url;
    event.target.value = "";
  }

  function changeZoom(value: number) {
    setZoom(value);
    if (!source) return;
    const nextScale = baseScale * value;
    const nextMaxX = Math.max(0, (source.width * nextScale - FRAME) / 2);
    const nextMaxY = Math.max(0, (source.height * nextScale - FRAME) / 2);
    setOffset((current) => ({ x: clamp(current.x, nextMaxX), y: clamp(current.y, nextMaxY) }));
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!source) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, originX: offsetX, originY: offsetY };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset({
      x: clamp(drag.originX + (event.clientX - drag.startX), maxX),
      y: clamp(drag.originY + (event.clientY - drag.startY), maxY),
    });
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function save() {
    if (!source || !imageRef.current) return;
    setError(null);
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Could not process the image. Please try another photo.");
      return;
    }
    const ratio = OUTPUT / FRAME;
    context.drawImage(
      imageRef.current,
      0,
      0,
      source.width,
      source.height,
      imageLeft * ratio,
      imageTop * ratio,
      displayWidth * ratio,
      displayHeight * ratio,
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Could not process the image. Please try another photo.");
          return;
        }
        if (blob.size > 1_000_000) {
          setError("The processed image is too large. Please try a different photo.");
          return;
        }
        const file = new File([blob], "avatar.jpg", { type: "image/jpeg" });
        startTransition(async () => {
          const formData = new FormData();
          formData.set("avatar", file);
          const result = await updateAvatarAction(formData);
          if (result.status === "success") {
            toast("success", result.message ?? "Photo updated.");
            clearSource();
            router.refresh();
          } else {
            setError(result.message ?? "We couldn't save your photo.");
          }
        });
      },
      "image/jpeg",
      0.9,
    );
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await removeAvatarAction();
      if (result.status === "success") {
        toast("success", result.message ?? "Photo removed.");
        router.refresh();
      } else {
        setError(result.message ?? "We couldn't remove your photo.");
      }
    });
  }

  return (
    <section aria-labelledby="profile-photo" className="rounded-2xl border border-line bg-white p-6">
      <h2 id="profile-photo" className="font-display text-lg font-semibold text-ink">Profile photo</h2>
      <p className="mt-1 text-sm text-muted">A clear headshot. JPG, PNG, or WebP, up to 5 MB.</p>

      <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-3">
          {source ? (
            <div
              className="relative touch-none overflow-hidden rounded-2xl border border-line bg-cream select-none"
              style={{ width: FRAME, height: FRAME, cursor: "grab" }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imageRef}
                src={source.url}
                alt="Photo preview"
                draggable={false}
                style={{
                  position: "absolute",
                  left: imageLeft,
                  top: imageTop,
                  width: displayWidth,
                  height: displayHeight,
                  maxWidth: "none",
                }}
              />
            </div>
          ) : (
            <Avatar url={avatarUrl} name={name} size={128} />
          )}

          {source ? (
            <>
              <div className="w-56">
                <label htmlFor="avatar-zoom" className="text-xs font-medium text-muted">Zoom</label>
                <input
                  id="avatar-zoom"
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onChange={(event) => changeZoom(Number(event.target.value))}
                  className="mt-1 w-full accent-olive"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={isPending}
                  className="rounded-full bg-olive px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:opacity-60"
                >
                  {isPending ? "Saving…" : "Save photo"}
                </button>
                <button
                  type="button"
                  onClick={clearSource}
                  disabled={isPending}
                  className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <label className="cursor-pointer rounded-full bg-olive px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-olive-dark">
                {avatarUrl ? "Change photo" : "Upload photo"}
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onFileChange}
                />
              </label>
              {avatarUrl ? (
                <button
                  type="button"
                  onClick={remove}
                  disabled={isPending}
                  className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-60"
                >
                  Remove
                </button>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex-1 text-sm text-muted">
          <p>Drag the image to position it inside the square, and use the zoom slider. The square is what others will see.</p>
          {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
          {isPending ? <p className="mt-2 text-xs text-muted">Saving…</p> : null}
        </div>
      </div>
    </section>
  );
}
