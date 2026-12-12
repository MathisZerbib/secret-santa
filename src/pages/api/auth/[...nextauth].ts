import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import EmailProvider from "next-auth/providers/email";
import AppleProvider from "next-auth/providers/apple";
import { sendMail } from "@/lib/secret-santa/mail";
import { Adapter } from "next-auth/adapters";
import prisma from "../../../../prisma/prisma";
import Stripe from "stripe";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

export const authOptions: NextAuthOptions = {
	adapter: PrismaAdapter(prisma) as Adapter,
	providers: [
		GoogleProvider({
			clientId: process.env.GOOGLE_CLIENT_ID!,
			clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
		}),
		// Connexion par lien magique (e-mail), envoyé via SendGrid.
		EmailProvider({
			from: process.env.SENDGRID_FROM_EMAIL,
			maxAge: 24 * 60 * 60,
			async sendVerificationRequest({ identifier, url }) {
				await sendMail({
					to: identifier,
					subject: "🎅 Ton lien de connexion Secret Santa",
					title: "Connexion à Secret Santa",
					body: "Clique sur le bouton ci-dessous pour te connecter. Ce lien est valable 24 heures.",
					cta: { label: "Me connecter", href: url },
				});
			},
		}),
		...(process.env.APPLE_ID && process.env.APPLE_SECRET
			? [AppleProvider({ clientId: process.env.APPLE_ID, clientSecret: process.env.APPLE_SECRET })]
			: []),
	],
	pages: {
		signIn: "/bienvenue",
		verifyRequest: "/bienvenue?verify=1",
	},
	secret: process.env.NEXTAUTH_SECRET,

	callbacks: {
		async signIn({ user, account }) {
			if (account?.provider === "google") {
				const existingUser = await prisma.user.findUnique({
					where: { email: user.email! },
				});

				if (existingUser) {
					// If the user exists but doesn't have a Google account linked
					if (!existingUser.googleId) {
						await prisma.user.update({
							where: { id: existingUser.id },
							data: { googleId: user.id },
						});
					}
					return true;
				}
			}
			return true;
		},
		async session({ session, user }) {
			session!.user!.id = user.id;
			session!.user!.stripeCustomerId = user.stripeCustomerId;
			session!.user!.isActive = user.isActive;
			session!.user!.subscriptionID = user.subscriptionID;
			return session;
		},
	},
	events: {
		createUser: async ({ user }) => {
			// App gratuite : le client Stripe n'est créé que si Stripe est encore configuré.
			if (!process.env.STRIPE_SECRET_KEY || !user.email) return;
			const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
				apiVersion: "2024-09-30.acacia",
			});

			await stripe.customers
				.create({
					email: user.email!,
					name: user.name!,
				})
				.then(async (customer) => {
					return prisma.user.update({
						where: { id: user.id },
						data: {
							stripeCustomerId: customer.id,
						},
					});
				})
				.catch((e) => console.error("[stripe] création client échouée", e));
		},
	},
};

export default NextAuth(authOptions);