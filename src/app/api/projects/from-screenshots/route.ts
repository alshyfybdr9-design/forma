import { requireApiUser } from "@/lib/supabase/auth";
import { apiError, json, readJsonBody, stringField } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createProject } from "@/lib/projects/service";
import { getConversation, insertMessage } from "@/lib/projects/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);

function parseDataUrl(value: string): { mimeType: string; data: string; bytes: number } {
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new AppError("INVALID_INPUT", "Invalid image upload.", 400);
  }
  const mimeType = match[1]!.toLowerCase();
  if (!ALLOWED.has(mimeType)) {
    throw new AppError("INVALID_INPUT", "Only PNG, JPG, and WebP screenshots are supported.", 400);
  }
  const data = match[2]!.replace(/\s+/g, "");
  const bytes = Math.floor((data.length * 3) / 4) - (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0);
  if (bytes <= 0 || bytes > MAX_IMAGE_BYTES) {
    throw new AppError("INVALID_INPUT", "Each screenshot must be 5 MB or smaller.", 400);
  }
  return { mimeType, data, bytes };
}

function styleInstruction(style: string | undefined): string {
  switch (style) {
    case "close":
      return "Closely reproduce the layout and visual structure from the screenshots, while keeping the result original code and using safe/original assets.";
    case "inspired":
      return "Use the screenshots as visual inspiration, but create an original design and layout that feels related rather than copied.";
    case "improve":
    default:
      return "Improve the design shown in the screenshots: keep the intent, but make it clearer, more premium, more accessible, and more responsive.";
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    await enforceRateLimit(supabase, {
      key: `screenshot-start:${user.id}`,
      ...RATE_LIMITS.redesignGenerate,
    });

    const body = await readJsonBody(request);
    const notes = stringField(body, "notes", 1200);
    const style = stringField(body, "style", 40);
    const name = stringField(body, "name", 120);
    const useBrand = body.useBrand !== false;
    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length === 0) {
      throw new AppError("INVALID_INPUT", "Upload at least one screenshot.", 400);
    }
    if (rawImages.length > MAX_IMAGES) {
      throw new AppError("INVALID_INPUT", "You can upload up to 4 screenshots.", 400);
    }

    const images = rawImages.map((item, index) => {
      if (!item || typeof item !== "object") {
        throw new AppError("INVALID_INPUT", "Invalid image upload.", 400);
      }
      const rec = item as Record<string, unknown>;
      const dataUrl = typeof rec.dataUrl === "string" ? rec.dataUrl : "";
      const parsed = parseDataUrl(dataUrl);
      const label =
        typeof rec.name === "string" && rec.name.trim()
          ? rec.name.trim().slice(0, 80)
          : `screenshot-${index + 1}`;
      return { ...parsed, label };
    });

    const prompt = [
      "Create a complete, production-quality static website based on the uploaded screenshot(s).",
      `Design mode: ${styleInstruction(style)}`,
      "Use the screenshots as visual reference. Detect sections, spacing, colors, typography, cards, images, buttons, and layout from them.",
      "Do not copy protected logos, trademarks, or proprietary images from the screenshots. Use original CSS/SVG art or stable Unsplash images when images are needed.",
      "Make the result responsive (desktop and mobile), accessible, and editable as clean static HTML/CSS/JS.",
      notes ? `User notes: ${notes}` : "",
      "If the screenshots show a real product, preserve the business intent but improve clarity and polish where appropriate.",
    ]
      .filter(Boolean)
      .join("\n");

    const project = await createProject({
      supabase,
      userId: user.id,
      name: name || "Screenshot Website",
      prompt,
      useBrand,
    });

    // Store images on the initial user message so generation can use them.
    const conversation = await getConversation(supabase, project.id);
    if (conversation) {
      // Replace the plain initial message with one that carries image metadata.
      // createProject already inserted the first user message; find and update is harder,
      // so insert a second message is not ideal. Instead, update directly.
      const { data: msgs } = await supabase
        .from("messages")
        .select("id")
        .eq("conversation_id", conversation.id)
        .eq("role", "user")
        .order("created_at", { ascending: true })
        .limit(1);
      const firstId = msgs?.[0]?.id;
      if (firstId) {
        await supabase
          .from("messages")
          .update({
            metadata: {
              kind: "initial",
              source: "screenshot",
              style: style ?? "improve",
              useBrand,
              images: images.map((img) => ({
                mimeType: img.mimeType,
                data: img.data,
                label: img.label,
              })),
            } as never,
          })
          .eq("id", firstId);
      } else {
        await insertMessage(supabase, {
          conversationId: conversation.id,
          role: "user",
          content: prompt,
          metadata: {
            kind: "initial",
            source: "screenshot",
            style: style ?? "improve",
            images: images.map((img) => ({ mimeType: img.mimeType, data: img.data, label: img.label })),
          },
        });
      }
    }

    console.info("[forma] screenshot project started", {
      userId: user.id,
      projectId: project.id,
      images: images.map((i) => ({ mimeType: i.mimeType, bytes: i.bytes })),
    });

    return json({ project: { id: project.id, name: project.name } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
