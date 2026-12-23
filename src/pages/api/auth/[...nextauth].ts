import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import EmailProvider from "next-auth/providers/email";
import AppleProvider from "next-auth/providers/apple";
import { seasonMood } from "@/lib/secret-santa/occasions";
import { sendMail } from "@/lib/secret-santa/mail";
import { Adapter } from "next-auth/adapters";
import prisma from "../../../../prisma/prisma";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

export const authOptions: NextAuthOptions = {
	adapter: PrismaAdapter(prisma) as Adapter,
	providers: [
		...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
			? [GoogleProvider({
					clientId: process.env.GOOGLE_CLIENT_ID,
					clientSecret: process.env.GOOGLE_CLIENT_SECRET,
				})]
			: []),
		// Connexion par lien magique (e-mail), envoyé via SMTP Gmail (voir mail.ts).
		EmailProvider({
			from: process.env.MAIL_FROM || process.env.GMAIL_USER,
			maxAge: 24 * 60 * 60,
			async sendVerificationRequest({ identifier, url }) {
				const sent = await sendMail({
					to: identifier,
					occasion: seasonMood() === "noel" ? "NOEL" : "FETE",
					subject: "🎁 Ton lien de connexion Secret Santa",
					title: "Connexion à Secret Santa",
					body: "Clique sur le bouton ci-dessous pour te connecter. Ce lien est valable 24 heures.",
					cta: { label: "Me connecter", href: url },
				});
				if (!sent) throw new Error("Impossible d'envoyer le lien de connexion par e-mail.");
			},
		}),
		...(process.env.APPLE_ID && process.env.APPLE_SECRET
			? [AppleProvider({ clientId: process.env.APPLE_ID, clientSecret: process.env.APPLE_SECRET })]
			: []),
	],
	pages: {
		signIn: "/connexion",
		verifyRequest: "/connexion?verify=1",
		error: "/connexion",
	},
	secret: process.env.NEXTAUTH_SECRET,

	callbacks: {
		async session({ session, user }) {
			session!.user!.id = user.id;
			session!.user!.guest = !!(user as { guest?: boolean }).guest;
			return session;
		},
	},
};

export default NextAuth(authOptions);
