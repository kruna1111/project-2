# CloudNest: deploying a website to AWS EKS with Jenkins and Docker

This project takes a website from GitHub to a live Kubernetes cluster on AWS. Jenkins builds a Docker image, pushes it to Docker Hub and deploys it to an EKS cluster with 2 worker nodes.

CloudNest is a made-up company. The website is plain HTML, CSS and JavaScript, so the focus here is the DevOps work.

## Architecture

![Animated diagram: code goes from the developer to GitHub, Jenkins, Docker Hub and the EKS cluster, and then visitors open the website](images/pipeline.svg)

## Tools used

| Tool | What it does in this project |
| --- | --- |
| Git and GitHub | Store the code |
| Jenkins | Runs the pipeline |
| Docker | Packs the website and Apache into one image |
| Docker Hub | Stores the image so the cluster can download it |
| AWS EKS | Runs the Kubernetes cluster |
| kubectl | Sends deployment changes to the cluster |

## How it works

1. The developer pushes the code to GitHub.
2. Jenkins clones the code onto the Jenkins server.
3. Jenkins builds a Docker image from the `Dockerfile`.
4. Jenkins pushes the image to Docker Hub with two tags: the build number and `latest`.
5. Jenkins logs in to AWS and connects to the EKS cluster.
6. Jenkins deploys to the cluster, and the worker nodes pull the image from Docker Hub.
7. The service creates an AWS load balancer, and visitors open the website through its address.

The Jenkins server is also where I run `kubectl` to manage the cluster. AWS runs the EKS control plane itself.

## Jenkins pipeline

| Stage | What happens |
| --- | --- |
| Clone Code | Gets the code from GitHub |
| Build Docker Image | Builds and tags the image |
| Push to DockerHub | Logs in and pushes both tags |
| Configure AWS & EKS | Checks the AWS login and connects to the cluster |
| Deploy to EKS | Updates the website on the cluster |

### Credentials

No password or key is written in the code. I installed the credentials plugins in Jenkins, then added two credentials under **Manage Jenkins > Credentials**:

| Credential | Used for |
| --- | --- |
| Docker Hub username and password | Pushing the image |
| AWS access key and secret key | Connecting to AWS and the EKS cluster |

The pipeline reads them with `withCredentials`, and Jenkins hides their values in the build log.

## Dockerfile

```dockerfile
FROM ubuntu
RUN apt-get update -y
RUN apt-get install -y apache2
COPY . /var/www/html
CMD ["/usr/sbin/apache2ctl", "-D", "FOREGROUND"]
```

It starts from Ubuntu, installs Apache, copies the website in, and keeps Apache running in the foreground so the container stays alive.

## Kubernetes setup

| File | What it does |
| --- | --- |
| Deployment | Keeps 2 copies of the website running. If a pod stops, Kubernetes starts a new one. |
| Service | Creates the AWS load balancer and sends visitors to the pods on port 80. It finds the pods by their label, `batch: aws`. |

## Check the deployment

```bash
kubectl get nodes                      # both worker nodes should be Ready
kubectl get pods                       # both pods should be Running
kubectl get svc waso-service           # EXTERNAL-IP is the website address
kubectl describe svc waso-service      # Endpoints should list two pod IPs
```

To see a new version go live, change the number in `js/version.js`, push the code and run the pipeline. The footer of every page shows the new version.

## Problems I faced and how I fixed them

### Jenkins could not open the kubeconfig file

- **Error:** `Permission denied: '/var/lib/jenkins/.kube/config'`
- **Cause:** the file belonged to `root`, but the pipeline runs as the `jenkins` user.
- **Fix:** `chown -R jenkins:jenkins /var/lib/jenkins/.kube`

### Pods were running, but the website was empty

- **Error:** `ERR_EMPTY_RESPONSE` in the browser
- **Cause:** the service was looking for `app=waso-app`, but the pods had the label `batch=aws`. `kubectl describe svc` showed no endpoints.
- **Fix:** changed the service selector to `batch: aws`. Both pod IPs then appeared under Endpoints.

## Clean up

EKS, the worker nodes and the load balancer cost money every hour. Delete the service first, so that AWS removes the load balancer, and then delete the worker nodes and the cluster.

```bash
kubectl delete svc waso-service
kubectl delete deployment deployment1
```
