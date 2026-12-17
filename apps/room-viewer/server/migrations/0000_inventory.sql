CREATE TABLE "dismissed_sources" (
	"room_id" text NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "dismissed_sources_room_id_source_pk" PRIMARY KEY("room_id","source")
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"room_id" text NOT NULL,
	"item_id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"sha256" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	CONSTRAINT "evidence_room_id_item_id_position_pk" PRIMARY KEY("room_id","item_id","position")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"room_id" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"location" text NOT NULL,
	"brand" text NOT NULL,
	"model" text NOT NULL,
	"serial" text NOT NULL,
	"description" text NOT NULL,
	"condition" text NOT NULL,
	"bought" text NOT NULL,
	"seller" text NOT NULL,
	"quote" text NOT NULL,
	"notes" text NOT NULL,
	"source" text NOT NULL,
	"order_date" text,
	"invoice" text,
	"order_link" text,
	"quantity" integer NOT NULL,
	"stolen" integer NOT NULL,
	"paid" bigint,
	"replacement" bigint,
	"estimate" jsonb,
	"created" text NOT NULL,
	"updated" text NOT NULL,
	CONSTRAINT "items_room_id_id_pk" PRIMARY KEY("room_id","id")
);
--> statement-breakpoint
CREATE TABLE "room_imports" (
	"room_id" text NOT NULL,
	"key" text NOT NULL,
	CONSTRAINT "room_imports_room_id_key_pk" PRIMARY KEY("room_id","key")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"incident" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dismissed_sources" ADD CONSTRAINT "dismissed_sources_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_room_id_item_id_items_room_id_id_fk" FOREIGN KEY ("room_id","item_id") REFERENCES "public"."items"("room_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_imports" ADD CONSTRAINT "room_imports_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;