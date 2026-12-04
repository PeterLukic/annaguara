import {NextResponse} from "next/server";

export function POST() {
  return NextResponse.json({code: "PROTOTYPE_DISABLED"}, {status: 503});
}
