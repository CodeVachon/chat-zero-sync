import { common, createLowlight } from "lowlight";

/**
 * Shared lowlight instance used by all TipTap CodeBlockLowlight extensions.
 * Created once at module level to avoid instantiating multiple copies of the
 * language registry across MessageComposer, EditMessageComposer, and MessageItem.
 */
export const lowlight = createLowlight(common);
